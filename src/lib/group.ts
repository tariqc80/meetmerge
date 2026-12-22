import type { Cadence, Group, RecurringGroup, WeekOfMonth } from "@/types";
import { getBrowserTimezone } from "@/lib/timezone";

/** True if the group is recurring. Legacy groups without `kind` are one-time. */
export function isRecurringGroup(group: Group): group is RecurringGroup {
  return group.kind === "recurring";
}

/**
 * The group's standard timezone. Legacy groups have none stored, so fall back to
 * the owner's timezone, then the viewer's browser timezone.
 */
export function getGroupTimezone(group: Group): string {
  if (group.timezone) return group.timezone;
  const owner = group.participants.find((p) => p.id === group.ownerId);
  return owner?.timezone || getBrowserTimezone();
}

export const CADENCE_OPTIONS: Cadence[] = ["weekly", "biweekly", "monthly"];

/** Short label for the cadence picker, e.g. "Bi-weekly" */
export function formatCadence(cadence: Cadence): string {
  switch (cadence) {
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Bi-weekly";
    case "monthly":
      return "Monthly";
  }
}

/** Descriptive label for headers, e.g. "Every other week" */
export function describeCadence(cadence: Cadence): string {
  switch (cadence) {
    case "weekly":
      return "Every week";
    case "biweekly":
      return "Every other week";
    case "monthly":
      return "Once a month";
  }
}

export const WEEK_OF_MONTH_OPTIONS: WeekOfMonth[] = [1, 2, 3, 4, "last"];

/** Label for a week of the month, e.g. 2 -> "2nd", "last" -> "Last" */
export function formatWeekOfMonth(week: WeekOfMonth): string {
  switch (week) {
    case 1:
      return "1st";
    case 2:
      return "2nd";
    case 3:
      return "3rd";
    case 4:
      return "4th";
    case "last":
      return "Last";
  }
}
