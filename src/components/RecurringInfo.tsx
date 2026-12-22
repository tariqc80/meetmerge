import { describeCadence } from "@/lib/group";
import { formatTimezone } from "@/lib/timezone";
import type { Cadence } from "@/types";

interface RecurringInfoProps {
  cadence: Cadence;
  groupTimezone: string;
  /** True when the reader's timezone differs from the group's */
  shifted: boolean;
  /** Whether the reader is filling in the grid or viewing the overlap */
  audience?: "participant" | "viewer";
}

/** Explains a recurring group's cadence and timezone anchoring above its grid. */
export function RecurringInfo({
  cadence,
  groupTimezone,
  shifted,
  audience = "participant",
}: RecurringInfoProps) {
  return (
    <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950 p-3 text-sm text-blue-900 dark:text-blue-100 space-y-1">
      <p>
        <span className="font-semibold">Recurring: {describeCadence(cadence)}.</span> Times are
        anchored to {formatTimezone(groupTimezone)}.
      </p>
      {shifted && (
        <p className="text-xs text-blue-700 dark:text-blue-300">
          {audience === "participant"
            ? "Hours are labeled in your local time"
            : "Your local time is shown under each hour"}
          , using today&apos;s offset. They may shift by an hour around daylight-saving changes.
        </p>
      )}
    </div>
  );
}
