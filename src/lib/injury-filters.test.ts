import { describe, expect, it } from "vitest";
import { injuriesHref, parseDirection, statusLabel } from "./injury-filters";

describe("parseDirection", () => {
  it("shows both directions by default", () => {
    expect(parseDirection({})).toBeUndefined();
  });

  it("accepts on and off in any case", () => {
    expect(parseDirection({ direction: "on" })).toBe("ON");
    expect(parseDirection({ direction: "OFF" })).toBe("OFF");
  });

  it("ignores other values and uses the first of a repeated parameter", () => {
    expect(parseDirection({ direction: "sideways" })).toBeUndefined();
    expect(parseDirection({ direction: ["off", "on"] })).toBe("OFF");
  });
});

describe("injuriesHref", () => {
  it("leaves the default out of the URL", () => {
    expect(injuriesHref("470.l.523652")).toBe("/leagues/470.l.523652/injuries");
  });

  it("adds the direction in lower case", () => {
    expect(injuriesHref("470.l.523652", "ON")).toBe("/leagues/470.l.523652/injuries?direction=on");
  });
});

describe("statusLabel", () => {
  it("shows the status when there is one", () => {
    expect(statusLabel("Questionable", true)).toBe("Questionable");
  });

  it("tells a listed player with no status from one off the report", () => {
    expect(statusLabel(null, true)).toBe("No status");
    expect(statusLabel(null, false)).toBe("Not on report");
  });
});
