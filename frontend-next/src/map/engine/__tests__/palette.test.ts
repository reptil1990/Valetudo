import { describe, expect, it } from "vitest";
import { contrastRatio, LAYER_COLORS, MAP_PALETTES, SEGMENT_COLOR_PATTERN } from "../palette";

describe.each(["light", "dark"] as const)("%s map palette", (mode) => {
    const palette = MAP_PALETTES[mode];

    it("colours the rooms with the five colours of the Glass surface", () => {
        expect(palette.segments).toEqual(["#4f8cff", "#2fd0a5", "#a78bfa", "#ffb057", "#ff7eb6"]);
    });

    it("draws walls as a gap in the map background colour", () => {
        expect(palette.wall).toBe(palette.background);
    });

    it("draws the path white at 80 %", () => {
        expect(palette.path).toBe("#ffffff");
        expect(palette.pathOpacity).toBe(0.8);
    });

    it("keeps the floor at 3:1 or more against the map background", () => {
        expect(contrastRatio(palette.floor, palette.background)).toBeGreaterThanOrEqual(3);
    });

    it("hands the same colours to the layer renderer", () => {
        expect(LAYER_COLORS.segments[mode]).toEqual(palette.segments);
        expect(LAYER_COLORS.floor?.[mode]).toBe(palette.floor);
        expect(LAYER_COLORS.wall?.[mode]).toBe(palette.wall);
    });
});

describe("SEGMENT_COLOR_PATTERN", () => {
    it("accepts only #rrggbb", () => {
        expect(SEGMENT_COLOR_PATTERN.test("#4f8cFF")).toBe(true);
        expect(SEGMENT_COLOR_PATTERN.test("red")).toBe(false);
        expect(SEGMENT_COLOR_PATTERN.test("#fff")).toBe(false);
        expect(SEGMENT_COLOR_PATTERN.test("#4f8cff00")).toBe(false);
    });
});

describe("contrastRatio", () => {
    it("matches the WCAG reference values", () => {
        expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
        expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    });
});
