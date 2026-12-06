import { RawMapData, RawMapEntity, RawMapEntityType, RawMapLayer, RawMapLayerType } from "@api/RawMapData";
import type { GlassLine } from "@api/types";
import { describe, expect, it } from "vitest";
// The backend filter is tested on the same grids; both must remove exactly the same pixels
import { fixtures } from "../../../../../backend/test/lib/utils/res/GlassLineMapFilter/fixtures.json";
import { computeGlassFilter, GlassFilterResult } from "../glassLineFilter";

interface Fixture {
    name: string;
    pixelSize: number;
    origin: number[];
    charger?: number[];
    robot?: number[];
    lines: number[][];
    grid: string[];
    expected: string[];
}

const layerFor = (c: string): { type: RawMapLayerType, segmentId?: string } => {
    if (c === "#") {
        return {type: RawMapLayerType.Wall};
    }
    if (c === ".") {
        return {type: RawMapLayerType.Floor};
    }

    return {type: RawMapLayerType.Segment, segmentId: c};
};

const point = (type: RawMapEntityType, fixture: Fixture, cell: number[]): RawMapEntity => {
    const [ox, oy] = fixture.origin;

    return {
        type: type,
        points: [(ox + cell[0]) * fixture.pixelSize, (oy + cell[1]) * fixture.pixelSize],
        metaData: {},
    };
};

const buildMap = (fixture: Fixture): RawMapData => {
    const [ox, oy] = fixture.origin;
    const layers = new Map<string, RawMapLayer>();

    fixture.grid.forEach((row, y) => {
        [...row].forEach((c, x) => {
            if (c === " ") {
                return;
            }
            if (!layers.has(c)) {
                const {type, segmentId} = layerFor(c);
                layers.set(c, {
                    type: type,
                    pixels: [],
                    metaData: {area: 0, segmentId: segmentId},
                    dimensions: {x: {min: 0, max: 0, mid: 0, avg: 0}, y: {min: 0, max: 0, mid: 0, avg: 0}, pixelCount: 0},
                });
            }
            layers.get(c)!.pixels.push(ox + x, oy + y);
        });
    });

    const entities: RawMapEntity[] = [];
    if (fixture.charger) {
        entities.push(point(RawMapEntityType.ChargerLocation, fixture, fixture.charger));
    }
    if (fixture.robot) {
        entities.push(point(RawMapEntityType.RobotPosition, fixture, fixture.robot));
    }

    return {
        metaData: {version: 2, nonce: "test"},
        size: {x: 5000, y: 5000},
        pixelSize: fixture.pixelSize,
        layers: [...layers.values()],
        entities: entities,
    };
};

const buildLines = (fixture: Fixture): GlassLine[] => {
    const [ox, oy] = fixture.origin;
    const ps = fixture.pixelSize;

    return fixture.lines.map(([x1, y1, x2, y2]) => {
        return {x1: (ox + x1) * ps, y1: (oy + y1) * ps, x2: (ox + x2) * ps, y2: (oy + y2) * ps};
    });
};

const cellIndex = (result: GlassFilterResult, fixture: Fixture, x: number, y: number): number => {
    return (fixture.origin[1] + y - result.offsetY) * result.width + fixture.origin[0] + x - result.offsetX;
};

const render = (fixture: Fixture, result: GlassFilterResult): string[] => {
    return fixture.grid.map((row, y) => {
        return [...row].map((c, x) => {
            if (c === " ") {
                return " ";
            }
            const i = cellIndex(result, fixture, x, y);
            const removed = c === "#" ? result.behindWall[i] : result.behindFloor[i];

            return removed ? "x" : c;
        }).join("");
    });
};

const allFixtures = fixtures as Fixture[];
const byName = (part: string): Fixture => allFixtures.find(f => f.name.includes(part))!;

describe("computeGlassFilter", () => {
    allFixtures.forEach(fixture => {
        it(`fixture: ${fixture.name}`, () => {
            const result = computeGlassFilter(buildMap(fixture), buildLines(fixture));

            expect(render(fixture, result)).toEqual(fixture.expected);
        });
    });

    it("counts the removed and the total floor area in cm²", () => {
        const fixture = byName("ghost room");
        const result = computeGlassFilter(buildMap(fixture), buildLines(fixture));
        const floorCells = (rows: string[]): number => rows.join("").replace(/[# x]/g, "").length;

        expect(result.totalArea).toBe(floorCells(fixture.grid) * 25);
        expect(result.removedArea).toBe((floorCells(fixture.grid) - floorCells(fixture.expected)) * 25);
        expect(result.removedArea).toBeGreaterThan(0);
    });

    it("keeps the flood depth from the dock for the animation", () => {
        const fixture = byName("ghost room");
        const result = computeGlassFilter(buildMap(fixture), buildLines(fixture));
        const [cx, cy] = fixture.charger!;

        expect(result.hasStart).toBe(true);
        expect(result.depth[cellIndex(result, fixture, cx, cy)]).toBe(0);
        expect(result.depth[cellIndex(result, fixture, cx + 1, cy)]).toBe(1);
        // Behind the line and walls are never reached
        expect(result.depth[cellIndex(result, fixture, 12, 2)]).toBe(-1);
        expect(result.depth[cellIndex(result, fixture, 0, 0)]).toBe(-1);
        expect(result.maxDepth).toBe(Math.max(...result.depth));
    });

    it("reports a line that cuts nothing off with zero removed area", () => {
        const fixture = byName("does not close");
        const result = computeGlassFilter(buildMap(fixture), buildLines(fixture));

        expect(result.hasStart).toBe(true);
        expect(result.removedArea).toBe(0);
    });

    it("finds no start without dock and robot", () => {
        const fixture = byName("no charger and no robot");
        const result = computeGlassFilter(buildMap(fixture), buildLines(fixture));

        expect(result.hasStart).toBe(false);
        expect(result.removedArea).toBe(0);
        expect(result.depth.every(d => d === -1)).toBe(true);
    });

    it("survives an empty map and a map with compressed pixels", () => {
        const empty: RawMapData = {...buildMap(byName("ghost room")), layers: []};
        expect(computeGlassFilter(empty, [{x1: 0, y1: 0, x2: 100, y2: 100}])).toMatchObject({width: 0, height: 0, removedArea: 0, hasStart: false});

        const fixture = byName("ghost room");
        const map = buildMap(fixture);
        map.layers.forEach(layer => {
            const compressed: number[] = [];
            for (let i = 0; i < layer.pixels.length; i += 2) {
                compressed.push(layer.pixels[i], layer.pixels[i + 1], 1);
            }
            layer.compressedPixels = compressed;
            layer.pixels = [];
        });
        expect(render(fixture, computeGlassFilter(map, buildLines(fixture)))).toEqual(fixture.expected);
    });

    it("filters a 1000x1000 map quickly", () => {
        const size = 1000;
        const floor: number[] = [];
        const wall: number[] = [];

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
                const divider = x === 500 && (y < 400 || y > 600);

                (border || divider ? wall : floor).push(x, y);
            }
        }
        const layer = (type: RawMapLayerType, pixels: number[]): RawMapLayer => {
            return {
                type: type,
                pixels: pixels,
                metaData: {area: 0},
                dimensions: {x: {min: 0, max: 0, mid: 0, avg: 0}, y: {min: 0, max: 0, mid: 0, avg: 0}, pixelCount: 0},
            };
        };
        const map: RawMapData = {
            metaData: {version: 2, nonce: "big"},
            size: {x: size * 5, y: size * 5},
            pixelSize: 5,
            layers: [layer(RawMapLayerType.Floor, floor), layer(RawMapLayerType.Wall, wall)],
            entities: [{type: RawMapEntityType.ChargerLocation, points: [250 * 5, 500 * 5], metaData: {}}],
        };

        const startedAt = performance.now();
        const result = computeGlassFilter(map, [{x1: 500 * 5, y1: 399 * 5, x2: 500 * 5, y2: 601 * 5}]);
        const elapsed = performance.now() - startedAt;

        // Interior is x 1..998; everything right of the line column goes
        expect(result.removedArea).toBe(498 * 998 * 25);
        expect(elapsed).toBeLessThan(1000);
    });
});
