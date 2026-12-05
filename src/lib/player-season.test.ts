import { describe, expect, it } from "vitest";
import type { PlayerWeek } from "./java-api";
import {
  formatWeeks,
  gameStatusLabel,
  isGsisId,
  outInjuries,
  parseSource,
  playerHref,
  practiceLabel,
} from "./player-season";

describe("isGsisId", () => {
  it("accepts nflverse GSIS ids", () => {
    expect(isGsisId("00-0036355")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isGsisId("40881")).toBe(false);
    expect(isGsisId("00-0036355/../x")).toBe(false);
    expect(isGsisId("")).toBe(false);
  });
});

describe("playerHref", () => {
  it("links to the player page under the league", () => {
    expect(playerHref("470.l.523652", "00-0036355")).toBe(
      "/leagues/470.l.523652/players/00-0036355",
    );
  });

  it("remembers the tab it came from", () => {
    expect(playerHref("470.l.523652", "00-0036355", "injuries")).toBe(
      "/leagues/470.l.523652/players/00-0036355?from=injuries",
    );
  });
});

describe("parseSource", () => {
  it("accepts the two tabs that link to players", () => {
    expect(parseSource({ from: "best-available" })).toBe("best-available");
    expect(parseSource({ from: ["injuries", "x"] })).toBe("injuries");
  });

  it("ignores anything else", () => {
    expect(parseSource({})).toBeUndefined();
    expect(parseSource({ from: "overview" })).toBeUndefined();
  });
});

describe("formatWeeks", () => {
  it("handles none and one week", () => {
    expect(formatWeeks([])).toBe("");
    expect(formatWeeks([5])).toBe("week 5");
  });

  it("collapses consecutive weeks into ranges", () => {
    expect(formatWeeks([2, 3, 4])).toBe("weeks 2–4");
    expect(formatWeeks([7, 2, 3, 4])).toBe("weeks 2–4 and 7");
    expect(formatWeeks([2, 5, 9, 10])).toBe("weeks 2, 5 and 9–10");
  });
});

function week(overrides: Partial<PlayerWeek>): PlayerWeek {
  return {
    week: 1,
    team: "CIN",
    opponent: null,
    gameStatus: "DID_NOT_PLAY",
    points: null,
    completions: null,
    attempts: null,
    passingYards: null,
    passingTds: null,
    interceptions: null,
    carries: null,
    rushingYards: null,
    rushingTds: null,
    receptions: null,
    targets: null,
    receivingYards: null,
    receivingTds: null,
    fumblesLost: null,
    onInjuryReport: true,
    reportStatus: null,
    injury: null,
    practiceStatus: null,
    out: false,
    ...overrides,
  };
}

describe("outInjuries", () => {
  it("lists each injury from the Out weeks once", () => {
    expect(
      outInjuries([
        week({ week: 2, out: true, injury: "Hamstring" }),
        week({ week: 3, out: true, injury: "Hamstring" }),
        week({ week: 4, out: false, injury: "Knee" }),
        week({ week: 6, out: true, injury: "Ankle" }),
        week({ week: 7, out: true, injury: null }),
      ]),
    ).toEqual(["Hamstring", "Ankle"]);
  });
});

describe("labels", () => {
  it("reads game statuses", () => {
    expect(gameStatusLabel("DID_NOT_PLAY")).toBe("Did not play");
    expect(gameStatusLabel("NOT_PLAYED_YET")).toBe("Not played yet");
    expect(gameStatusLabel("UNKNOWN")).toBe("No stats");
  });

  it("shortens practice statuses", () => {
    expect(practiceLabel("Did Not Participate In Practice")).toBe("DNP in practice");
    expect(practiceLabel("Limited Participation in Practice")).toBe("Limited in practice");
    expect(practiceLabel("Full Participation in Practice")).toBe("Full practice");
    expect(practiceLabel("Out (Definitely Will Not Play)")).toBe("Out (Definitely Will Not Play)");
    expect(practiceLabel(null)).toBeNull();
  });
});
