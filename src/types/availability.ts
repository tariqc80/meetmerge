/**
 * A single hour block of availability on a specific date.
 * `date` is an ISO date string (YYYY-MM-DD), `hour` is 0-23.
 */
export interface TimeBlock {
  date: string; // "2026-03-10"
  hour: number; // 0-23
}

/**
 * A single hour block of availability on a day of the week, for recurring groups.
 * Always expressed in the group's timezone.
 */
export interface WeeklyBlock {
  day: number; // 0 (Sunday) – 6 (Saturday)
  hour: number; // 0-23
}

/** Recurrence cadence for a recurring group */
export type Cadence = "weekly" | "biweekly" | "monthly";

/** Which occurrence of a weekday within a month, for monthly groups */
export type WeekOfMonth = 1 | 2 | 3 | 4 | "last";

/** A participant's submitted availability */
export interface Participant {
  id: string;
  name: string;
  email: string;
  timezone: string; // IANA timezone identifier, e.g. "America/New_York"
  blocks: TimeBlock[]; // one-time groups; empty for recurring groups
  weeklyBlocks?: WeeklyBlock[]; // recurring groups, in the group's timezone
  weeksOfMonth?: WeekOfMonth[]; // monthly groups only
  submittedAt: string; // ISO date string
}

/** Fields shared by every group */
interface GroupBase {
  id: string;
  title: string;
  createdAt: string; // ISO date string
  ownerId: string; // participant ID of the group creator
  timezone?: string; // IANA timezone used as the group's standard; absent on legacy groups
  participants: Participant[];
}

/** A group scheduling a single event within a date range. `kind` is absent on legacy groups. */
export interface OneTimeGroup extends GroupBase {
  kind?: "one-time";
  startDate: string; // YYYY-MM-DD — first day of the availability range
  endDate: string; // YYYY-MM-DD — last day of the availability range
}

/** A group scheduling a recurring event on a weekday/hour pattern */
export interface RecurringGroup extends GroupBase {
  kind: "recurring";
  cadence: Cadence;
}

/** A group scheduling session */
export type Group = OneTimeGroup | RecurringGroup;

/** Overlap info for a given time block */
export interface OverlapBlock extends TimeBlock {
  count: number;
  participantNames: string[];
}

/** Overlap info for a given weekly block */
export interface WeeklyOverlapBlock extends WeeklyBlock {
  count: number;
  participantNames: string[];
}

/** How many participants chose a given week of the month */
export interface WeekOfMonthTally {
  week: WeekOfMonth;
  count: number;
  participantNames: string[];
}

/** Session info stored in localStorage per group */
export interface ParticipantSession {
  participantId: string;
  name: string;
  email: string;
}
