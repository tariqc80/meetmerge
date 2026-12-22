# Implementation Plan: Recurring Events

**Status:** Implemented on branch `feature/recurring-events`  · **Date:** 2026-12-22 · **Estimated size:** Medium (about the size of the timezone commit `a202a82`)

## Summary

When creating a group, the owner chooses **One-time** (works exactly as it does today) or **Recurring**, with a cadence of **Weekly**, **Bi-weekly** or **Monthly**. In a recurring group, people vote on a Sunday–Saturday × hour grid that has no dates. Every group gets its own timezone, which is the standard everyone's votes are measured against.

## Settled decisions

| # | Decision |
|---|----------|
| D1 | One-time vs. recurring is chosen at creation and can't be changed afterwards. |
| D2 | The cadences are weekly, bi-weekly and monthly. Nothing else in this iteration. |
| D3 | **Bi-weekly** uses the same 7-day grid as weekly, labeled "every other week." There's no Week A / Week B. |
| D4 | **Monthly** uses the "2nd Tuesday at 7 PM" pattern: the weekday/hour grid plus a choice of which weeks of the month work (1st, 2nd, 3rd, 4th, last). |
| D5 | Every group has a timezone. It defaults to the owner's detected timezone, and the owner can change it at creation. |
| D6 | Recurring votes are saved as weekday + hour **in the group's timezone** (not UTC). |
| D7 | A participant sees only the group's 6 AM–10 PM window, with the hours labeled in their own local time. |
| D8 | Exceptions, end dates and calendar invites are out of scope. The group agrees on a time here, then schedules the event outside the app. |
| D9 | Existing groups that don't have the new fields are treated as one-time. No data migration. |

## Key design consequence of D6 + D7

The participant's recurring grid is **laid out in the group's timezone**. Columns are the group's weekdays and rows are the group's hours 6 AM–10 PM. Only the **row labels** change, showing what each row is in the participant's own time (for example, "11 PM (prev. day)").

This means:
- **No conversion when saving.** The cell a participant clicks already *is* the group-timezone slot, so votes can never fall outside the grid or move after they're saved.
- Each participant's timezone offset is worked out once, using today's offset (current daylight saving rules).
- A footnote explains: *"Your local times use today's offset and may shift by an hour around daylight-saving changes."*
- For a timezone with a 30- or 45-minute offset (for example, India at UTC+5:30), a row label reads like "4:30 PM". The cells still hold whole hours in the group's timezone.

## Data model changes (`src/types/availability.ts`)

- **Group** gets:
  - `kind`: `"one-time" | "recurring"` (optional; missing means one-time, per D9)
  - `cadence`: `"weekly" | "biweekly" | "monthly"` (recurring groups only)
  - `timezone`: the IANA timezone name (optional on old groups; falls back to the owner's timezone, then the viewer's)
  - `startDate` / `endDate` are used by one-time groups only
- A new **`WeeklyBlock`** type: `{ day: 0–6, hour: 0–23 }`, in the group's timezone.
- **Participant** gets:
  - `weeklyBlocks?: WeeklyBlock[]` (recurring groups)
  - `weeksOfMonth?: (1 | 2 | 3 | 4 | "last")[]` (monthly groups only)
  - `blocks` stays as is for one-time groups.
- A helper `getGroupKind(group)` centralizes the D9 default so no other code checks for a missing field.

*Why separate fields instead of reusing `blocks`:* Keeping `TimeBlock` unchanged guarantees that one-time behavior and the existing tests stay exactly as they are. The type checker then forces every place that uses recurring data to handle it explicitly.

## Phases

Each phase ends in a state that type-checks and passes tests, so each can be committed separately.

### Phase 1: Types and pure logic
- Add the types and the `getGroupKind` helper.
- `timezone.ts`: a function that returns the participant↔group offset at the current moment, plus a row-label formatter that handles the previous- or next-day marker.
- `overlap.ts`: `computeWeeklyOverlap(participants)`, which just counts votes because everything is already in the group's timezone. Add a week-of-month tally for monthly groups.
- **Tests:** weekly overlap counts; day-wrap labels in both directions (e.g. New York ↔ Tokyo); a 30-minute-offset label; a group timezone equal to the participant's (no shift); week-of-month tallies.

### Phase 2: Grids work with either column type
- Refactor `WeekGrid` and `OverlapGrid` so they take a list of **columns** (a key and a label) and **row labels** instead of computing dates from `startDate` and `endDate` themselves.
- One-time groups pass date columns grouped by week (as today). Recurring groups pass the 7 weekday columns as a single block.
- Click-and-drag selection, highlighting of the current user's cells and the heatmap colors stay the same.
- **Risk:** this is the step most likely to break one-time groups. After it, one-time groups must look and behave exactly as they do today. Check this manually before moving on.

### Phase 3: Create form (`src/app/page.tsx`)
- Add a One-time / Recurring toggle.
- Recurring: show a cadence picker (Weekly / Bi-weekly / Monthly) and hide the date range.
- Add a group timezone picker for both kinds. It defaults to the detected timezone and reuses the participant page's selector.

### Phase 4: Participant page (`src/app/group/[groupId]/page.tsx`)
- Branch on the group kind. Recurring groups show:
  - a cadence label in the header ("Weekly", "Every other week" or "Monthly"), plus "Times are anchored to *group timezone*"
  - the weekday grid with local-time row labels (D7) and the daylight-saving footnote
  - for monthly groups only, a multi-select for which weeks of the month work; at least one is required to submit
- Saving writes `weeklyBlocks` (and `weeksOfMonth`). Update `addParticipant` and `updateParticipant` to accept recurring data.
- If a participant changes their timezone in the join form, the row labels update right away.

### Phase 5: Overlap view (`src/app/group/[groupId]/view/page.tsx`)
- Recurring groups show the weekday heatmap in the group's timezone, with a viewer-local label next to each hour (decided earlier).
- Monthly groups also show a small week-of-month tally ("2nd: 5/6, 4th: 3/6, …").
- One-time groups are unchanged: they keep converting to the viewer's timezone as they do today.

### Phase 6: Docs
- CLAUDE.md: describe the recurring mode and fix the documented grid hours (the code is 6 AM–10 PM; the doc says 7 AM).

## Out of scope / existing issues noticed (not part of this plan)

**Follow-ups, to be fixed after this feature ships:**

1. **Simultaneous saves can be lost.** `addParticipant`, `updateParticipant` and `removeParticipant` read the whole participant list, change it and write it all back without a transaction. If two people submit at the same moment, one submission is lost. Fix with a Firestore transaction. The fix must cover both `blocks` and the new `weeklyBlocks` / `weeksOfMonth` fields.
2. **The owner's "Edit" panel on the view page doesn't work.** It shows a block count but has no grid, so the owner can't actually change anything. This feature leaves it as is. The fix will reuse the Phase 2 grid, which handles both group kinds.

**Other notes:**
- **Edge case for monthly groups:** if a participant's local day differs from the group's, their "2nd Tuesday" is the group's "2nd Tuesday", and the row labels show the day shift. This is accepted under D6, and no special handling is planned.
- **No `firestore.rules` file in the repo.** The new fields don't change security, but it's worth knowing that any client can write to any group.

## Acceptance checklist

- [ ] One-time groups (new and existing) look and behave exactly as before.
- [ ] Recurring groups can be created with each cadence. The date range is hidden; the cadence and group timezone are saved.
- [ ] A participant in a different timezone sees grid rows labeled in their local time, with a day marker when the day differs.
- [ ] Votes are saved as weekday + hour in the group's timezone, and the overlap view counts them correctly.
- [ ] Monthly groups require and tally week-of-month choices.
- [ ] `npm run typecheck`, `npm run lint` and `npm test` pass, and the new unit tests cover the Phase 1 logic.
