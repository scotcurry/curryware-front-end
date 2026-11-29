import { describe, expect, it } from "vitest";
import { filtersHref, parseFilters } from "./best-available-filters";

describe("parseFilters", () => {
  it("defaults to every position sorted by total points", () => {
    expect(parseFilters({})).toEqual({ position: undefined, sort: "total" });
  });

  it("accepts a position in any case and the per_game sort", () => {
    expect(parseFilters({ position: "wr", sort: "per_game" })).toEqual({
      position: "WR",
      sort: "per_game",
    });
  });

  it("ignores positions and sorts the API doesn't support", () => {
    expect(parseFilters({ position: "K", sort: "name" })).toEqual({
      position: undefined,
      sort: "total",
    });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(parseFilters({ position: ["TE", "QB"] }).position).toBe("TE");
  });
});

describe("filtersHref", () => {
  it("leaves the defaults out of the URL", () => {
    expect(filtersHref("470.l.838859", { sort: "total" })).toBe(
      "/leagues/470.l.838859/best-available",
    );
  });

  it("adds position and non-default sort", () => {
    expect(filtersHref("470.l.838859", { position: "RB", sort: "per_game" })).toBe(
      "/leagues/470.l.838859/best-available?position=RB&sort=per_game",
    );
  });
});
