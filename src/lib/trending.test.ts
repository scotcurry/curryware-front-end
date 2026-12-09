import { describe, expect, it } from "vitest";
import type { TrendingPlayer } from "./java-api";
import { formatStandardDeviations, usageFor } from "./trending";

describe("formatStandardDeviations", () => {
  it("signs the value and rounds to one decimal", () => {
    expect(formatStandardDeviations(2.04)).toBe("+2.0 sd");
    expect(formatStandardDeviations(-2.46)).toBe("-2.5 sd");
  });
});

describe("usageFor", () => {
  const base = {
    seasonCarriesPerGame: 14,
    lastGameCarries: 20,
    recentCarriesPerGame: 16.67,
    carriesTrend1: 6,
    carriesTrend3: 2.67,
    seasonTargetsPerGame: 7,
    lastGameTargets: 16,
    recentTargetsPerGame: 10,
    targetsTrend1: 9,
    targetsTrend3: 3,
  } as TrendingPlayer;

  it("uses carries for running backs and targets for receivers", () => {
    expect(usageFor({ ...base, usageStat: "CARRIES" })).toMatchObject({
      label: "Carries",
      lastGame: 20,
      trend3: 2.67,
    });
    expect(usageFor({ ...base, usageStat: "TARGETS" })).toMatchObject({
      label: "Targets",
      lastGame: 16,
      trend3: 3,
    });
  });

  it("has no usage for quarterbacks", () => {
    expect(usageFor({ ...base, usageStat: null })).toBeNull();
  });
});
