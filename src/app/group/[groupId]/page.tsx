"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import { WeekGrid } from "@/components/WeekGrid";
import { SubmissionCounter } from "@/components/SubmissionCounter";
import { WeekOfMonthPicker } from "@/components/WeekOfMonthPicker";
import { RecurringInfo } from "@/components/RecurringInfo";
import { addParticipant, updateParticipant } from "@/lib/storage";
import type { AvailabilityUpdate } from "@/lib/storage";
import { useGroup } from "@/lib/useGroup";
import { getSession, saveSession } from "@/lib/session";
import {
  detectTimezoneByIP,
  getBrowserTimezone,
  getTimezoneOptions,
  formatTimezone,
  getOffsetDifferenceMinutes,
} from "@/lib/timezone";
import { getGroupTimezone, isRecurringGroup } from "@/lib/group";
import {
  buildDateSections,
  buildHourRows,
  buildLocalHourRows,
  buildWeekdaySections,
  cellKey,
  cellsToTimeBlocks,
  cellsToWeeklyBlocks,
  timeBlocksToCells,
  weeklyBlocksToCells,
} from "@/lib/grid";
import type { GridCell } from "@/lib/grid";
import type { Group, Participant, WeekOfMonth } from "@/types";

/** A participant's saved availability as grid cells, for either kind of group. */
function participantCells(group: Group, participant: Participant): GridCell[] {
  return isRecurringGroup(group)
    ? weeklyBlocksToCells(participant.weeklyBlocks ?? [])
    : timeBlocksToCells(participant.blocks);
}

/** Grid cells converted back to the fields saved for this kind of group. */
function cellsToAvailability(
  group: Group,
  cells: GridCell[],
  weeksOfMonth: WeekOfMonth[],
): AvailabilityUpdate {
  if (!isRecurringGroup(group)) return { blocks: cellsToTimeBlocks(cells) };
  return {
    blocks: [],
    weeklyBlocks: cellsToWeeklyBlocks(cells),
    ...(group.cadence === "monthly" ? { weeksOfMonth } : {}),
  };
}

export default function AvailabilityPage() {
  const params = useParams<{ groupId: string }>();
  const { group, loading } = useGroup(params.groupId);

  // Check if this participant already has a session for this group
  const session = useMemo(() => getSession(params.groupId), [params.groupId]);
  const existingParticipant = useMemo(
    () =>
      session && group ? group.participants.find((p) => p.id === session.participantId) : null,
    [session, group],
  );
  const isReturning = !!existingParticipant;

  // Join form state — pre-fill from session if owner visiting for first time
  const [name, setName] = useState(session?.name ?? "");
  const [email, setEmail] = useState(session?.email ?? "");
  const [timezone, setTimezone] = useState(getBrowserTimezone());
  const timezoneOptions = useMemo(() => getTimezoneOptions(), []);

  // Auto-detect timezone from IP on mount
  useEffect(() => {
    detectTimezoneByIP().then(setTimezone);
  }, []);

  // Grid state — initialize with existing availability if returning
  const [selectedCells, setSelectedCells] = useState<GridCell[]>(
    group && existingParticipant ? participantCells(group, existingParticipant) : [],
  );
  const [weeksOfMonth, setWeeksOfMonth] = useState<WeekOfMonth[]>(
    existingParticipant?.weeksOfMonth ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  // Sync existing availability when group data loads for returning users
  const [synced, setSynced] = useState(false);
  if (group && existingParticipant && !synced) {
    setSelectedCells(participantCells(group, existingParticipant));
    setWeeksOfMonth(existingParticipant.weeksOfMonth ?? []);
    setSynced(true);
  }

  // Grid layout: dated weeks for one-time groups; a single Sun–Sat week for recurring
  // groups, with rows in the group's timezone labeled in the participant's local time.
  const participantTimezone = existingParticipant?.timezone || timezone;
  const groupTimezone = group ? getGroupTimezone(group) : participantTimezone;
  const offsetMinutes = useMemo(
    () => getOffsetDifferenceMinutes(groupTimezone, participantTimezone),
    [groupTimezone, participantTimezone],
  );
  const recurring = group && isRecurringGroup(group) ? group : null;
  const oneTimeRange = group && !isRecurringGroup(group) ? group : null;
  const sections = useMemo(
    () =>
      oneTimeRange
        ? buildDateSections(oneTimeRange.startDate, oneTimeRange.endDate)
        : buildWeekdaySections(),
    [oneTimeRange],
  );
  const rows = useMemo(
    () => (recurring ? buildLocalHourRows(offsetMinutes) : buildHourRows()),
    [recurring, offsetMinutes],
  );
  const isMonthly = recurring?.cadence === "monthly";
  const needsWeeks = isMonthly && weeksOfMonth.length === 0;

  const handleToggleCell = useCallback((cell: GridCell) => {
    setSelectedCells((prev) => {
      const key = cellKey(cell.column, cell.hour);
      const exists = prev.some((c) => cellKey(c.column, c.hour) === key);
      if (exists) {
        return prev.filter((c) => cellKey(c.column, c.hour) !== key);
      }
      return [...prev, cell];
    });
    setSaved(false);
  }, []);

  const handleBulkUpdate = useCallback((toAdd: GridCell[], toRemove: GridCell[]) => {
    setSelectedCells((prev) => {
      const removeKeys = new Set(toRemove.map((c) => cellKey(c.column, c.hour)));
      const next = prev.filter((c) => !removeKeys.has(cellKey(c.column, c.hour)));
      const existing = new Set(next.map((c) => cellKey(c.column, c.hour)));
      for (const cell of toAdd) {
        const key = cellKey(cell.column, cell.hour);
        if (!existing.has(key)) {
          next.push(cell);
          existing.add(key);
        }
      }
      return next;
    });
    setSaved(false);
  }, []);

  const handleWeeksChange = useCallback((weeks: WeekOfMonth[]) => {
    setWeeksOfMonth(weeks);
    setSaved(false);
  }, []);

  async function handleSubmitNew() {
    if (!group || !name.trim() || !email.trim()) return;
    setSubmitting(true);
    // Reuse session ID if owner, otherwise generate new
    const participantId = session?.participantId ?? uuidv4();
    await addParticipant(group.id, {
      id: participantId,
      name: name.trim(),
      email: email.trim(),
      timezone,
      blocks: [],
      ...cellsToAvailability(group, selectedCells, weeksOfMonth),
      submittedAt: new Date().toISOString(),
    });
    saveSession(group.id, {
      participantId,
      name: name.trim(),
      email: email.trim(),
    });
    setSubmitting(false);
    setSaved(true);
  }

  async function handleUpdate() {
    if (!group || !session) return;
    setSubmitting(true);
    await updateParticipant(
      group.id,
      session.participantId,
      cellsToAvailability(group, selectedCells, weeksOfMonth),
    );
    setSubmitting(false);
    setSaved(true);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </main>
    );
  }

  if (!group) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Group not found.</p>
      </main>
    );
  }

  // New participant: show join form before the grid
  if (!isReturning && !saved) {
    return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold">{group.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Enter your details to add your availability
          </p>
        </div>

        <div className="max-w-xs space-y-3">
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
              Your timezone
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {formatTimezone(tz)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs text-gray-400 dark:text-gray-500">
          Click to select hours, or click and drag to select a range.
        </p>

        {recurring && (
          <RecurringInfo
            cadence={recurring.cadence}
            groupTimezone={groupTimezone}
            shifted={offsetMinutes !== 0}
          />
        )}

        <WeekGrid
          sections={sections}
          rows={rows}
          selectedCells={selectedCells}
          onToggleCell={handleToggleCell}
          onBulkUpdate={handleBulkUpdate}
        />

        {isMonthly && <WeekOfMonthPicker selected={weeksOfMonth} onChange={handleWeeksChange} />}

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleSubmitNew}
            disabled={
              !name.trim() ||
              !email.trim() ||
              selectedCells.length === 0 ||
              needsWeeks ||
              submitting
            }
            className="rounded-lg bg-blue-500 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? "Submitting..." : "Submit Availability"}
          </button>
          <SubmissionCounter count={group.participants.length} />
        </div>

        <a href={`/group/${group.id}/view`} className="text-sm text-blue-500 hover:underline">
          View group availability
        </a>
      </main>
    );
  }

  // Returning participant or just submitted: show grid for editing
  const displayName = isReturning ? session!.name : name;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{group.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Welcome back, {displayName}. Edit your availability below.
          </p>
        </div>
        <SubmissionCounter count={group.participants.length} />
      </div>

      <p className="text-xs text-gray-400 dark:text-gray-500">
        Click to select hours, or click and drag to select a range.
      </p>

      {recurring && (
        <RecurringInfo
          cadence={recurring.cadence}
          groupTimezone={groupTimezone}
          shifted={offsetMinutes !== 0}
        />
      )}

      <WeekGrid
        sections={sections}
        rows={rows}
        selectedCells={selectedCells}
        onToggleCell={handleToggleCell}
        onBulkUpdate={handleBulkUpdate}
      />

      {isMonthly && <WeekOfMonthPicker selected={weeksOfMonth} onChange={handleWeeksChange} />}

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={handleUpdate}
          disabled={submitting || saved || needsWeeks}
          className="rounded-lg bg-blue-500 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saved ? "Saved" : submitting ? "Saving..." : "Save Changes"}
        </button>
        <a href={`/group/${group.id}/view`} className="text-sm text-blue-500 hover:underline">
          View group availability
        </a>
      </div>
    </main>
  );
}
