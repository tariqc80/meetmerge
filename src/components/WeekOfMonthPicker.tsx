"use client";

import { WEEK_OF_MONTH_OPTIONS, formatWeekOfMonth } from "@/lib/group";
import type { WeekOfMonth } from "@/types";

interface WeekOfMonthPickerProps {
  selected: WeekOfMonth[];
  onChange: (weeks: WeekOfMonth[]) => void;
}

/** Multi-select for which weeks of the month work, for monthly recurring groups. */
export function WeekOfMonthPicker({ selected, onChange }: WeekOfMonthPickerProps) {
  function toggle(week: WeekOfMonth) {
    const next = selected.includes(week)
      ? selected.filter((w) => w !== week)
      : WEEK_OF_MONTH_OPTIONS.filter((w) => w === week || selected.includes(w));
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
        Which weeks of the month work for you?
      </p>
      <div className="flex flex-wrap gap-2">
        {WEEK_OF_MONTH_OPTIONS.map((week) => {
          const active = selected.includes(week);
          return (
            <button
              key={String(week)}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(week)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "border-blue-500 bg-blue-500 text-white hover:bg-blue-600"
                  : "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-800"
              }`}
            >
              {formatWeekOfMonth(week)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-gray-400 dark:text-gray-500">
        e.g. picking &ldquo;2nd&rdquo; with Tuesday 7 PM on the grid means the 2nd Tuesday of each
        month.
      </p>
    </div>
  );
}
