import { describe, it, expect } from "vitest";
import {
  buildGroupHourRows,
  buildLocalHourRows,
  buildWeekdaySections,
  cellsToWeeklyBlocks,
  weeklyBlocksToCells,
} from "./grid";

describe("buildWeekdaySections", () => {
  it("returns one Sun–Sat section keyed by weekday index", () => {
    const sections = buildWeekdaySections();
    expect(sections).toHaveLength(1);
    expect(sections[0].columns.map((c) => c.key)).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
    expect(sections[0].columns[0].label).toBe("Sun");
  });
});

describe("buildLocalHourRows", () => {
  it("labels rows with group hours when there is no offset", () => {
    const rows = buildLocalHourRows(0);
    expect(rows[0]).toEqual({ hour: 6, label: "6 AM", sublabel: undefined });
    expect(rows).toHaveLength(17);
  });

  it("labels group-timezone rows in local time, marking day changes", () => {
    // Group New York, participant Tokyo in summer: +13h
    const rows = buildLocalHourRows(780);
    expect(rows.find((r) => r.hour === 6)).toEqual({ hour: 6, label: "7 PM", sublabel: undefined });
    expect(rows.find((r) => r.hour === 22)).toEqual({
      hour: 22,
      label: "11 AM",
      sublabel: "next day",
    });
  });

  it("marks the previous day for negative offsets", () => {
    // Group Tokyo, participant New York in summer: -13h
    const rows = buildLocalHourRows(-780);
    expect(rows.find((r) => r.hour === 6)?.sublabel).toBe("prev. day");
  });
});

describe("buildGroupHourRows", () => {
  it("omits local sublabels when the viewer shares the group timezone", () => {
    expect(buildGroupHourRows(0)[0]).toEqual({ hour: 6, label: "6 AM" });
  });

  it("shows the viewer's local time under each group hour", () => {
    // Group London, viewer India in winter: +5:30
    const row = buildGroupHourRows(330).find((r) => r.hour === 20);
    expect(row).toEqual({ hour: 20, label: "8 PM", sublabel: "1:30 AM +1d" });
  });
});

describe("weekly cell conversions", () => {
  it("round-trips weekly blocks through grid cells", () => {
    const blocks = [
      { day: 0, hour: 9 },
      { day: 6, hour: 22 },
    ];
    expect(cellsToWeeklyBlocks(weeklyBlocksToCells(blocks))).toEqual(blocks);
  });
});
