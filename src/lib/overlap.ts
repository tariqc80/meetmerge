import type { Participant, OverlapBlock, WeeklyOverlapBlock, WeekOfMonthTally } from "@/types";
import { WEEK_OF_MONTH_OPTIONS } from "@/lib/group";
import { convertBlocks } from "@/lib/timezone";

/**
 * Compute overlap blocks from a list of participants.
 * All blocks are normalized to `viewerTimezone` before comparison,
 * so participants in different timezones are compared by actual time.
 * Returns an OverlapBlock for every (date, hour) that at least one participant selected.
 */
export function computeOverlap(
  participants: Participant[],
  viewerTimezone?: string,
): OverlapBlock[] {
  const map = new Map<string, OverlapBlock>();

  for (const participant of participants) {
    // Convert this participant's blocks to the viewer's timezone (or leave as-is)
    const blocks =
      viewerTimezone && participant.timezone
        ? convertBlocks(participant.blocks, participant.timezone, viewerTimezone)
        : participant.blocks;

    for (const block of blocks) {
      const key = `${block.date}-${block.hour}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.participantNames.push(participant.name);
      } else {
        map.set(key, {
          date: block.date,
          hour: block.hour,
          count: 1,
          participantNames: [participant.name],
        });
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Compute overlap for a recurring group. Weekly blocks are already stored in the
 * group's timezone, so no conversion is needed — this just counts.
 * Returns a WeeklyOverlapBlock for every (day, hour) that at least one participant selected.
 */
export function computeWeeklyOverlap(participants: Participant[]): WeeklyOverlapBlock[] {
  const map = new Map<string, WeeklyOverlapBlock>();

  for (const participant of participants) {
    for (const block of participant.weeklyBlocks ?? []) {
      const key = `${block.day}-${block.hour}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.participantNames.push(participant.name);
      } else {
        map.set(key, {
          day: block.day,
          hour: block.hour,
          count: 1,
          participantNames: [participant.name],
        });
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Tally which weeks of the month participants chose, for monthly groups.
 * Returns one entry per option (1st, 2nd, 3rd, 4th, last), including zero counts.
 */
export function computeWeekOfMonthTally(participants: Participant[]): WeekOfMonthTally[] {
  return WEEK_OF_MONTH_OPTIONS.map((week) => {
    const names = participants.filter((p) => p.weeksOfMonth?.includes(week)).map((p) => p.name);
    return { week, count: names.length, participantNames: names };
  });
}
