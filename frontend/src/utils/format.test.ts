import { describe, expect, it } from "vitest";
import { fmtNum, fmtPercent } from "./format";

describe("fmtNum", () => {
  it("shows a dash for missing values", () => {
    expect(fmtNum(null)).toBe("-");
    expect(fmtNum(undefined)).toBe("-");
  });

  it("keeps ordinary values readable", () => {
    expect(fmtNum(0)).toBe("0");
    expect(fmtNum(1.504)).toBe("1.504");
    expect(fmtNum(-2.5)).toBe("-2.5");
    expect(fmtNum(123.456789)).toBe("123.46");
  });

  it("switches to scientific notation for extreme magnitudes", () => {
    expect(fmtNum(0.0005324)).toBe("5.324e-4");
    expect(fmtNum(12345678)).toBe("1.235e+7");
  });
});

describe("fmtPercent", () => {
  it("formats ratios as percentages", () => {
    expect(fmtPercent(1)).toBe("100%");
    expect(fmtPercent(0.9524)).toBe("95.2%");
    expect(fmtPercent(0.92)).toBe("92%");
  });
});
