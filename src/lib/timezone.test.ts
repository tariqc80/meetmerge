import { describe, it, expect } from "vitest";
import { getOffsetDifferenceMinutes, shiftHour } from "./timezone";
import { formatMinutesOfDay } from "./dates";

const SUMMER = new Date("2026-07-01T12:00:00Z");
const WINTER = new Date("2026-01-15T12:00:00Z");

describe("getOffsetDifferenceMinutes", () => {
  it("is zero for the same timezone", () => {
    expect(getOffsetDifferenceMinutes("America/New_York", "America/New_York", SUMMER)).toBe(0);
  });

  it("uses the offsets in effect at the given instant", () => {
    // New York is UTC-4 in summer, UTC-5 in winter; Tokyo is always UTC+9
    expect(getOffsetDifferenceMinutes("America/New_York", "Asia/Tokyo", SUMMER)).toBe(780);
    expect(getOffsetDifferenceMinutes("America/New_York", "Asia/Tokyo", WINTER)).toBe(840);
    expect(getOffsetDifferenceMinutes("Asia/Tokyo", "America/New_York", SUMMER)).toBe(-780);
  });

  it("handles half-hour offsets", () => {
    expect(getOffsetDifferenceMinutes("UTC", "Asia/Kolkata", SUMMER)).toBe(330);
  });
});

describe("shiftHour", () => {
  it("stays on the same day without wrapping", () => {
    expect(shiftHour(9, -180)).toEqual({ minutes: 360, dayShift: 0 });
  });

  it("wraps forward to the next day", () => {
    // 10 PM New York = 11 AM next day in Tokyo (summer)
    expect(shiftHour(22, 780)).toEqual({ minutes: 660, dayShift: 1 });
  });

  it("wraps back to the previous day", () => {
    // 6 AM Tokyo = 5 PM previous day in New York (summer)
    expect(shiftHour(6, -780)).toEqual({ minutes: 1020, dayShift: -1 });
  });

  it("lands exactly on midnight as the next day", () => {
    expect(shiftHour(22, 120)).toEqual({ minutes: 0, dayShift: 1 });
  });
});

describe("formatMinutesOfDay", () => {
  it("formats whole hours like formatHour", () => {
    expect(formatMinutesOfDay(540)).toBe("9 AM");
    expect(formatMinutesOfDay(0)).toBe("12 AM");
  });

  it("includes minutes for half-hour offsets", () => {
    expect(formatMinutesOfDay(990)).toBe("4:30 PM");
    expect(formatMinutesOfDay(45)).toBe("12:45 AM");
  });
});
