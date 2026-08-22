import { describe, expect, it } from "vitest";
import { fixedClock } from "../src/clock";

describe("fixedClock", () => {
  it("returns the value it was built with", () => {
    expect(fixedClock(1_700_000_000_000).now()).toBe(1_700_000_000_000);
  });
});
