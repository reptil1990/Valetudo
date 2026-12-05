import { describe, expect, it } from "vitest";
import { contrastRatio, LAYER_COLORS, MAP_PALETTES, relativeLuminance } from "../palette";

describe.each(["light", "dark"] as const)("%s map palette", (mode) => {
    const palette = MAP_PALETTES[mode];

    it("has eight segment colours", () => {
        expect(palette.segments).toHaveLength(8);
        expect(new Set(palette.segments).size).toBe(8);
    });

    it.each(MAP_PALETTES[mode].segments)("keeps %s at 3:1 or more against the map background and the path", (color) => {
        expect(contrastRatio(color, palette.background)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(color, palette.path)).toBeGreaterThanOrEqual(3);
    });

    it("keeps the floor at 3:1 or more against the map background", () => {
        expect(contrastRatio(palette.floor, palette.background)).toBeGreaterThanOrEqual(3);
    });

    it("draws walls darker than the floor", () => {
        expect(relativeLuminance(palette.wall)).toBeLessThan(relativeLuminance(palette.floor));
    });

    it("hands the same colours to the layer renderer", () => {
        expect(LAYER_COLORS.segments[mode]).toEqual(palette.segments);
        expect(LAYER_COLORS.floor?.[mode]).toBe(palette.floor);
        expect(LAYER_COLORS.wall?.[mode]).toBe(palette.wall);
    });
});

describe("contrastRatio", () => {
    it("matches the WCAG reference values", () => {
        expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
        expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    });
});
