import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RawMapData, RawMapEntityType } from "@api/RawMapData";
import { preprocessMap } from "@api/mapUtils";
import { PathDrawer } from "@classic/map/PathDrawer";
import StructureManager from "@classic/map/StructureManager";
import SegmentLabelMapStructure from "@classic/map/structures/map_structures/SegmentLabelMapStructure";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { MapEngine } from "../MapEngine";

const {FakeContextWrapper} = vi.hoisted(() => {
    class FakeContextWrapper {
        getTransform() {
            return {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0};
        }

        setTransform(): void {
            /* not under test */
        }

        translate(): void {
            /* not under test */
        }

        scale(): void {
            /* not under test */
        }

        getScaleFactor() {
            return {scaleX: 1, scaleY: 1};
        }

        mapPointToCurrentTransform(x: number, y: number) {
            return {x: x, y: y};
        }
    }

    return {FakeContextWrapper: FakeContextWrapper};
});

vi.mock("@classic/map/utils/Canvas2DContextTrackingWrapper", () => {
    return {Canvas2DContextTrackingWrapper: FakeContextWrapper};
});

vi.mock("@classic/map/MapLayerManager", () => {
    return {
        MapLayerManager: function () {
            return {
                draw: vi.fn(() => Promise.resolve()),
                getCanvas: vi.fn(() => ({})),
                setSelectedSegmentIds: vi.fn(),
                setSegmentColorOverrides: vi.fn(),
                destroy: vi.fn(),
            };
        },
    };
});

vi.mock("@classic/map/PathDrawer", () => {
    return {PathDrawer: {drawPaths: vi.fn(() => Promise.resolve({}))}};
});

const map = preprocessMap(JSON.parse(JSON.stringify(fixtureMap)) as RawMapData);

const createEngine = (interactive = false): MapEngine => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", {get: () => 400});
    Object.defineProperty(canvas, "clientHeight", {get: () => 300});
    vi.spyOn(canvas, "getContext").mockReturnValue({} as never);

    return new MapEngine(canvas, {interactive: interactive});
};

const settle = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
        await new Promise(resolve => {
            setTimeout(resolve, 0);
        });
    }
};

describe("MapEngine map content", () => {
    beforeEach(() => {
        vi.stubGlobal("ResizeObserver", function () {
            return {observe: () => undefined, disconnect: () => undefined};
        });
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
        vi.mocked(PathDrawer.drawPaths).mockClear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("by default turns every entity into structures, labels the segments and draws the paths white at 80 %", async () => {
        const update = vi.spyOn(StructureManager.prototype, "updateMapStructuresFromMapData");
        const engine = createEngine(true);

        engine.setMap(map);
        await settle();

        expect(update).toHaveBeenLastCalledWith(expect.objectContaining({entities: map.entities}));
        const manager = update.mock.contexts[update.mock.contexts.length - 1] as StructureManager;
        expect(manager.getMapStructures().some(s => s.type === SegmentLabelMapStructure.TYPE)).toBe(true);
        expect(vi.mocked(PathDrawer.drawPaths).mock.lastCall?.[0]).toEqual(expect.objectContaining({color: "#ffffff", opacity: 0.8}));

        engine.destroy();
    });

    it("leaves the labels off a non-interactive preview unless asked for them", async () => {
        const update = vi.spyOn(StructureManager.prototype, "updateMapStructuresFromMapData");
        const engine = createEngine(false);
        const hasLabels = (): boolean => {
            const manager = update.mock.contexts[update.mock.contexts.length - 1] as StructureManager;

            return manager.getMapStructures().some(s => s.type === SegmentLabelMapStructure.TYPE);
        };

        engine.setMap(map);
        await settle();
        expect(hasLabels()).toBe(false);

        engine.setMapContent({segmentLabels: true});
        await settle();
        expect(hasLabels()).toBe(true);

        engine.destroy();
    });

    it("limits the map structures to the filtered entities, hides labels and fades the paths", async () => {
        const update = vi.spyOn(StructureManager.prototype, "updateMapStructuresFromMapData");
        const engine = createEngine();
        const onlyCharger = (e: { type: RawMapEntityType }): boolean => e.type === RawMapEntityType.ChargerLocation;

        engine.setMapContent({entityFilter: onlyCharger, segmentLabels: false, pathOpacity: 0.5});
        engine.setMap(map);
        await settle();

        const entities = (update.mock.lastCall![0]).entities;
        expect(entities.length).toBeGreaterThan(0);
        expect(entities.every(onlyCharger)).toBe(true);
        const manager = update.mock.contexts[update.mock.contexts.length - 1] as StructureManager;
        expect(manager.getMapStructures().some(s => s.type === SegmentLabelMapStructure.TYPE)).toBe(false);
        expect(vi.mocked(PathDrawer.drawPaths).mock.lastCall?.[0].opacity).toBeCloseTo(0.4);

        engine.destroy();
    });

    it("skips the paths entirely at opacity 0 and redraws when the content changes", async () => {
        const update = vi.spyOn(StructureManager.prototype, "updateMapStructuresFromMapData");
        const engine = createEngine();
        engine.setMap(map);
        await settle();
        const callsBefore = update.mock.calls.length;
        vi.mocked(PathDrawer.drawPaths).mockClear();

        engine.setMapContent({pathOpacity: 0});
        await settle();

        expect(update.mock.calls.length).toBe(callsBefore + 1);
        expect(PathDrawer.drawPaths).not.toHaveBeenCalled();

        engine.destroy();
    });

    it("draws only the plain paths underneath with the coverage stroke width, then all paths as usual", async () => {
        const engine = createEngine();

        engine.setMapContent({coveragePathWidth: 5});
        engine.setMap(map);
        await settle();

        const calls = vi.mocked(PathDrawer.drawPaths).mock.calls.map(call => call[0]);
        expect(calls).toHaveLength(2);
        expect(calls[0].width).toBe(5);
        expect(calls[0].pathMapEntities.length).toBeGreaterThan(0);
        expect(calls[0].pathMapEntities.every(e => e.type === RawMapEntityType.Path)).toBe(true);
        expect(calls[1].width).toBeUndefined();
        expect(calls[1].pathMapEntities.length).toBeGreaterThanOrEqual(calls[0].pathMapEntities.length);

        engine.destroy();
    });

    it("draws no coverage stroke by default", async () => {
        const engine = createEngine();

        engine.setMap(map);
        await settle();

        expect(PathDrawer.drawPaths).toHaveBeenCalledTimes(1);

        engine.destroy();
    });
});
