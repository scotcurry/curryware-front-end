import { describe, expect, it } from "vitest";
import { filtersHref, parseFilters, withView } from "./best-available-filters";

describe("parseFilters", () => {
  it("defaults to the points view, every position, sorted by total points", () => {
    expect(parseFilters({})).toEqual({
      view: "points",
      position: undefined,
      sort: "total",
    });
  });

  it("accepts a position in any case and the per_game sort", () => {
    expect(parseFilters({ position: "wr", sort: "per_game" })).toEqual({
      view: "points",
      position: "WR",
      sort: "per_game",
    });
  });

  it("ignores positions and sorts the API doesn't support", () => {
    expect(parseFilters({ position: "K", sort: "name" })).toEqual({
      view: "points",
      position: undefined,
      sort: "total",
    });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(parseFilters({ position: ["TE", "QB"] }).position).toBe("TE");
  });

  it("reads the trending view with its own sorts", () => {
    expect(parseFilters({ view: "trending", sort: "usage_1", position: "rb" })).toEqual({
      view: "trending",
      position: "RB",
      sort: "usage_1",
    });
  });

  it("defaults the trending view to the 3-game points trend", () => {
    expect(parseFilters({ view: "trending" }).sort).toBe("points_3");
    // A points-view sort isn't a trending sort.
    expect(parseFilters({ view: "trending", sort: "per_game" }).sort).toBe("points_3");
    // And a trending sort isn't a points-view sort.
    expect(parseFilters({ sort: "usage_3" }).sort).toBe("total");
  });

  it("treats an unknown view as the points view", () => {
    expect(parseFilters({ view: "chart" }).view).toBe("points");
  });
});

describe("filtersHref", () => {
  it("leaves the defaults out of the URL", () => {
    expect(filtersHref("470.l.838859", { view: "points", sort: "total" })).toBe(
      "/leagues/470.l.838859/best-available",
    );
    expect(filtersHref("470.l.838859", { view: "trending", sort: "points_3" })).toBe(
      "/leagues/470.l.838859/best-available?view=trending",
    );
  });

  it("adds position and non-default sort", () => {
    expect(
      filtersHref("470.l.838859", { view: "points", position: "RB", sort: "per_game" }),
    ).toBe("/leagues/470.l.838859/best-available?position=RB&sort=per_game");
    expect(
      filtersHref("470.l.838859", { view: "trending", position: "WR", sort: "usage_3" }),
    ).toBe("/leagues/470.l.838859/best-available?view=trending&position=WR&sort=usage_3");
  });
});

describe("withView", () => {
  it("keeps the position and resets the sort to the new view's default", () => {
    expect(withView({ view: "points", position: "RB", sort: "per_game" }, "trending")).toEqual({
      view: "trending",
      position: "RB",
      sort: "points_3",
    });
    expect(withView({ view: "trending", sort: "usage_1" }, "points")).toEqual({
      view: "points",
      position: undefined,
      sort: "total",
    });
  });
});
