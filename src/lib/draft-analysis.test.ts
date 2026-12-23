import { describe, expect, it } from "vitest";
import {
  draftHref,
  ordinal,
  parseTeam,
  pickLabel,
  positionChange,
  selectedTeamKey,
  signed,
  surplusClass,
} from "./draft-analysis";
import type { TeamDraftValue } from "./java-api";

describe("parseTeam", () => {
  it("accepts a team key", () => {
    expect(parseTeam({ team: "470.l.523652.t.10" })).toBe("470.l.523652.t.10");
  });

  it("ignores anything else and uses the first of a repeated parameter", () => {
    expect(parseTeam({})).toBeUndefined();
    expect(parseTeam({ team: "mine" })).toBeUndefined();
    expect(parseTeam({ team: ["470.l.1.t.2", "470.l.1.t.3"] })).toBe("470.l.1.t.2");
  });
});

describe("draftHref", () => {
  it("leaves the default team out of the URL", () => {
    expect(draftHref("470.l.523652")).toBe("/leagues/470.l.523652/draft");
  });

  it("adds the team", () => {
    expect(draftHref("470.l.523652", "470.l.523652.t.3")).toBe(
      "/leagues/470.l.523652/draft?team=470.l.523652.t.3",
    );
  });
});

describe("selectedTeamKey", () => {
  const teams = [{ teamKey: "470.l.1.t.4" }, { teamKey: "470.l.1.t.10" }] as TeamDraftValue[];

  it("uses the requested team when it is in the league", () => {
    expect(selectedTeamKey({ teams, myTeamKey: "470.l.1.t.10" }, "470.l.1.t.4")).toBe("470.l.1.t.4");
  });

  it("falls back to the account's own team, then the top-ranked team", () => {
    expect(selectedTeamKey({ teams, myTeamKey: "470.l.1.t.10" }, "470.l.9.t.1")).toBe("470.l.1.t.10");
    expect(selectedTeamKey({ teams, myTeamKey: null }, undefined)).toBe("470.l.1.t.4");
    expect(selectedTeamKey({ teams: [], myTeamKey: null }, undefined)).toBeUndefined();
  });
});

describe("signed", () => {
  it("shows the sign with one decimal", () => {
    expect(signed(167.24)).toBe("+167.2");
    expect(signed(-83.6)).toBe("−83.6");
    expect(signed(0.04)).toBe("0.0");
    expect(signed(-0.04)).toBe("0.0");
  });
});

describe("positionChange", () => {
  it("shows where the player was drafted and finished", () => {
    expect(positionChange({ position: "RB", positionDrafted: 35, positionFinish: 2 })).toBe(
      "RB35 → RB2",
    );
  });

  it("shows a dash when the player has no points", () => {
    expect(positionChange({ position: "WR", positionDrafted: 7, positionFinish: null })).toBe(
      "WR7 → —",
    );
  });
});

describe("pickLabel", () => {
  it("shows the round and pick in a snake draft and the price in an auction", () => {
    expect(pickLabel({ round: 13, pick: 125, cost: null })).toBe("Rd 13, #125");
    expect(pickLabel({ round: 1, pick: 4, cost: 52 })).toBe("$52");
  });
});

describe("surplusClass", () => {
  it("colors gains green, losses red and zero gray", () => {
    expect(surplusClass(12)).toContain("green");
    expect(surplusClass(-3)).toContain("red");
    expect(surplusClass(0)).toContain("zinc");
  });
});

describe("ordinal", () => {
  it("uses st, nd, rd and th, with th for the teens", () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "10th", "11th", "12th", "13th", "21st", "22nd", "112th",
    ]);
  });
});
