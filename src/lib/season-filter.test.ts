import { describe, expect, it } from "vitest";
import { parseSeason, seasonHref, seasonsNewestFirst } from "./season-filter";

describe("seasonsNewestFirst", () => {
  it("sorts newest first and drops duplicates", () => {
    expect(seasonsNewestFirst([2024, 2026, 2025, 2026])).toEqual([2026, 2025, 2024]);
  });
});

describe("parseSeason", () => {
  const seasons = [2026, 2025, 2024];

  it("shows the newest season by default", () => {
    expect(parseSeason({}, seasons)).toBe(2026);
  });

  it("accepts a season that has leagues", () => {
    expect(parseSeason({ season: "2024" }, seasons)).toBe(2024);
    expect(parseSeason({ season: ["2025", "2024"] }, seasons)).toBe(2025);
  });

  it("falls back to the newest season for unknown or malformed values", () => {
    expect(parseSeason({ season: "1999" }, seasons)).toBe(2026);
    expect(parseSeason({ season: "abc" }, seasons)).toBe(2026);
    expect(parseSeason({ season: "" }, seasons)).toBe(2026);
  });

  it("is undefined when there are no seasons", () => {
    expect(parseSeason({ season: "2026" }, [])).toBeUndefined();
  });
});

describe("seasonHref", () => {
  it("leaves the newest season out of the URL", () => {
    expect(seasonHref(2026, 2026)).toBe("/");
  });

  it("adds older seasons as a query", () => {
    expect(seasonHref(2023, 2026)).toBe("/?season=2023");
  });
});
