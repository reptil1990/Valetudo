import { describe, expect, it } from "vitest";
import { RawMapLayer, RawMapLayerType } from "@api/RawMapData";
import { PROCESS_LAYERS } from "@classic/map/MapLayerManagerUtils";
import { LAYER_COLORS } from "../palette";

// Two 4×4 rooms side by side, the first at x 0–3, the second at x 4–7
const room = (segmentId: string, left: number): RawMapLayer => {
    const pixels: number[] = [];
    for (let y = 0; y < 4; y++) {
        for (let x = left; x < left + 4; x++) {
            pixels.push(x, y);
        }
    }
    const axis = (min: number, max: number) => ({min: min, max: max, mid: (min + max) / 2, avg: (min + max) / 2});

    return {
        type: RawMapLayerType.Segment,
        metaData: {segmentId: segmentId, area: 16 * 25},
        pixels: pixels,
        dimensions: {x: axis(left, left + 3), y: axis(0, 3), pixelCount: 16},
    } as RawMapLayer;
};

const layers = [room("1", 0), room("2", 4)];

const colorAt = (pixelData: Uint8ClampedArray, width: number, x: number, y: number): string => {
    const offset = (x + y * width) * 4;

    return "#" + [0, 1, 2].map(i => pixelData[offset + i].toString(16).padStart(2, "0")).join("");
};

describe("segment colour overrides", () => {
    it("paint only the overridden segment in its colour", () => {
        const plain = PROCESS_LAYERS(layers, 5, "dark", [], LAYER_COLORS);
        const result = PROCESS_LAYERS(layers, 5, "dark", [], LAYER_COLORS, {"1": "#123456"});

        expect(colorAt(result.pixelData, result.width, 1, 1)).toBe("#123456");
        expect(colorAt(plain.pixelData, plain.width, 1, 1)).not.toBe("#123456");
        expect(colorAt(result.pixelData, result.width, 5, 1)).toBe(colorAt(plain.pixelData, plain.width, 5, 1));
    });

    it("render two neighbours in the same colour when both are given it", () => {
        const result = PROCESS_LAYERS(layers, 5, "dark", [], LAYER_COLORS, {"1": "#ff7eb6", "2": "#ff7eb6"});

        expect(colorAt(result.pixelData, result.width, 1, 1)).toBe("#ff7eb6");
        expect(colorAt(result.pixelData, result.width, 5, 1)).toBe("#ff7eb6");
    });

    it("ignore unknown segment ids, invalid colours and inherited property names", () => {
        const plain = PROCESS_LAYERS(layers, 5, "light", [], LAYER_COLORS);
        const result = PROCESS_LAYERS(layers, 5, "light", [], LAYER_COLORS, {"99": "#abcdef", "2": "red"});
        const inherited = PROCESS_LAYERS([room("constructor", 0)], 5, "light", [], LAYER_COLORS, {});

        expect(result.pixelData).toEqual(plain.pixelData);
        expect(inherited.width).toBe(4);
    });

    it("dim an overridden room like the others when it is not selected", () => {
        const result = PROCESS_LAYERS(layers, 5, "dark", ["2"], LAYER_COLORS, {"1": "#808080", "2": "#808080"});

        expect(colorAt(result.pixelData, result.width, 5, 1)).toBe("#808080");
        expect(colorAt(result.pixelData, result.width, 1, 1)).toBe("#404040");
    });
});
