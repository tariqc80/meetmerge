import type { OverlapBlock, TimeBlock, WeeklyBlock, WeeklyOverlapBlock } from "@/types";
import {
  getDateRange,
  groupDatesByWeek,
  formatDateLabel,
  formatHour,
  formatMinutesOfDay,
  GRID_HOURS,
  WEEKDAY_LABELS,
} from "@/lib/dates";
import { shiftHour } from "@/lib/timezone";

/**
 * Generic grid model shared by one-time (date columns) and recurring (weekday columns)
 * groups. A column key is a YYYY-MM-DD date for one-time groups, or a weekday index
 * ("0"–"6") for recurring groups.
 */
export interface GridCell {
  column: string;
  hour: number;
}

export interface OverlapCell extends GridCell {
  count: number;
  participantNames: string[];
}

export interface GridColumn {
  key: string;
  label: string;
}

/** One visual grid block (a week of dates, or the single Sun–Sat recurring week) */
export interface GridSection {
  columns: GridColumn[];
}

export interface GridRow {
  hour: number; // the stored hour this row represents
  label: string;
  sublabel?: string;
}

export function cellKey(column: string, hour: number): string {
  return `${column}|${hour}`;
}

// ── Sections ────────────────────────────────────────────────────────────────

/** Date columns from startDate to endDate, split into Sun–Sat weeks */
export function buildDateSections(startDate: string, endDate: string): GridSection[] {
  return groupDatesByWeek(getDateRange(startDate, endDate)).map((week) => ({
    columns: week.map((date) => ({ key: date, label: formatDateLabel(date) })),
  }));
}

/** A single Sun–Sat section with no dates, for recurring groups */
export function buildWeekdaySections(): GridSection[] {
  return [{ columns: WEEKDAY_LABELS.map((label, day) => ({ key: String(day), label })) }];
}

// ── Rows ────────────────────────────────────────────────────────────────────

function dayShiftLabel(dayShift: number): string | undefined {
  if (dayShift < 0) return "prev. day";
  if (dayShift > 0) return "next day";
  return undefined;
}

/** Plain hour rows (6 AM–10 PM) */
export function buildHourRows(): GridRow[] {
  return GRID_HOURS.map((hour) => ({ hour, label: formatHour(hour) }));
}

/**
 * Rows for a participant filling in a recurring grid. Each row is a group-timezone
 * hour, labeled with the participant's local time. `diffMinutes` is group -> local.
 */
export function buildLocalHourRows(diffMinutes: number): GridRow[] {
  return GRID_HOURS.map((hour) => {
    const { minutes, dayShift } = shiftHour(hour, diffMinutes);
    return { hour, label: formatMinutesOfDay(minutes), sublabel: dayShiftLabel(dayShift) };
  });
}

/**
 * Rows for the recurring overlap view: labeled with the group-timezone hour, plus the
 * viewer's local time underneath when it differs. `diffMinutes` is group -> viewer.
 */
export function buildGroupHourRows(diffMinutes: number): GridRow[] {
  return GRID_HOURS.map((hour) => {
    if (diffMinutes === 0) return { hour, label: formatHour(hour) };
    const { minutes, dayShift } = shiftHour(hour, diffMinutes);
    const shift = dayShift < 0 ? " −1d" : dayShift > 0 ? " +1d" : "";
    return { hour, label: formatHour(hour), sublabel: `${formatMinutesOfDay(minutes)}${shift}` };
  });
}

// ── Conversions ─────────────────────────────────────────────────────────────

export function timeBlocksToCells(blocks: TimeBlock[]): GridCell[] {
  return blocks.map((b) => ({ column: b.date, hour: b.hour }));
}

export function cellsToTimeBlocks(cells: GridCell[]): TimeBlock[] {
  return cells.map((c) => ({ date: c.column, hour: c.hour }));
}

export function weeklyBlocksToCells(blocks: WeeklyBlock[]): GridCell[] {
  return blocks.map((b) => ({ column: String(b.day), hour: b.hour }));
}

export function cellsToWeeklyBlocks(cells: GridCell[]): WeeklyBlock[] {
  return cells.map((c) => ({ day: Number(c.column), hour: c.hour }));
}

export function overlapBlocksToCells(blocks: OverlapBlock[]): OverlapCell[] {
  return blocks.map(({ date, ...rest }) => ({ column: date, ...rest }));
}

export function weeklyOverlapBlocksToCells(blocks: WeeklyOverlapBlock[]): OverlapCell[] {
  return blocks.map(({ day, ...rest }) => ({ column: String(day), ...rest }));
}
