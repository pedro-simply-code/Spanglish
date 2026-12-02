import { describe, expect, it } from "vitest";
import { csvCell, monthRange, toCsv } from "@/lib/csv";
import { buildClassInvite } from "@/lib/ics";

describe("CSV export", () => {
  it("quotes, escapes and neutralizes spreadsheet formulas", () => {
    expect(csvCell("María, Pérez")).toBe('"María, Pérez"');
    expect(csvCell('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-12.50")).toBe("-12.50");
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a"], [["ñ"]]).startsWith("﻿a\r\nñ")).toBe(true);
  });

  it("reads YYYY-MM and falls back to the current month", () => {
    const range = monthRange("2026-02");
    expect(range.start.toISOString()).toBe("2026-02-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(monthRange("nope", new Date("2026-11-26T10:00:00Z")).label).toBe("2026-11");
    expect(monthRange("2026-12").end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("class invitation", () => {
  const base = {
    classId: "c1",
    title: "Spanglish · Viajes; aeropuertos",
    description: "Viajes",
    startsAt: new Date("2026-12-01T15:00:00Z"),
    endsAt: new Date("2026-12-01T15:50:00Z"),
    url: "https://app.example/classes/c1",
  };

  it("adds a confirmed event with a 15-minute alarm", () => {
    const ics = buildClassInvite(base);
    expect(ics).toContain("METHOD:PUBLISH");
    expect(ics).toContain("UID:c1@spanglish.academy");
    expect(ics).toContain("DTSTART:20261201T150000Z");
    expect(ics).toContain("SUMMARY:Spanglish · Viajes\\; aeropuertos");
    expect(ics).toContain("TRIGGER:-PT15M");
    expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
  });

  it("cancels the same event", () => {
    const ics = buildClassInvite({ ...base, canceled: true });
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).not.toContain("VALARM");
  });
});
