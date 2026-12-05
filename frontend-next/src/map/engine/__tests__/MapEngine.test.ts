import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawMapData } from "@api/RawMapData";
import { preprocessMap } from "@api/mapUtils";
import ZoneClientStructure from "@classic/map/structures/client_structures/ZoneClientStructure";
import { TapTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/TapTouchHandlerEvent";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { MapEngine } from "../MapEngine";

// jsdom has neither DOMMatrix nor a 2D context; with an identity transform, canvas pixels are map pixels
const {FakeContextWrapper, layerManagers, touchHandlers} = vi.hoisted(() => {
    class FakeContextWrapper {
        transform = {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0};

        getTransform() {
            return {...this.transform};
        }

        setTransform(): void {
            /* the fit is not under test here */
        }

        translate(): void {
            /* not tracked */
        }

        scale(): void {
            /* not tracked */
        }

        getScaleFactor() {
            return {scaleX: 1, scaleY: 1};
        }

        mapPointToCurrentTransform(x: number, y: number) {
            return {x: x, y: y};
        }

        save(): void {
            /* not tracked */
        }

        restore(): void {
            /* not tracked */
        }

        getContext(): unknown {
            return {};
        }
    }

    return {
        FakeContextWrapper: FakeContextWrapper,
        layerManagers: [] as Array<Record<string, ReturnType<typeof vi.fn>>>,
        touchHandlers: [] as Array<EventTarget>,
    };
});

vi.mock("@classic/map/utils/Canvas2DContextTrackingWrapper", () => {
    return {Canvas2DContextTrackingWrapper: FakeContextWrapper};
});

vi.mock("@classic/map/MapLayerManager", () => {
    return {
        MapLayerManager: function () {
            const manager = {
                draw: vi.fn(() => Promise.resolve()),
                getCanvas: vi.fn(() => ({})),
                setSelectedSegmentIds: vi.fn(),
                destroy: vi.fn(),
            };
            layerManagers.push(manager);

            return manager;
        },
    };
});

vi.mock("@classic/map/PathDrawer", () => {
    return {PathDrawer: {drawPaths: () => Promise.resolve({})}};
});

vi.mock("@classic/map/utils/touch_handling/TouchHandler", () => {
    return {
        TouchHandler: function () {
            const handler = new EventTarget();
            touchHandlers.push(handler);

            return handler;
        },
    };
});

const map = preprocessMap(JSON.parse(JSON.stringify(fixtureMap)) as RawMapData);

const createEngine = (): MapEngine => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", {get: () => 400});
    Object.defineProperty(canvas, "clientHeight", {get: () => 300});
    vi.spyOn(canvas, "getContext").mockReturnValue({} as never);

    return new MapEngine(canvas);
};

const tap = (x: number, y: number): void => {
    touchHandlers[touchHandlers.length - 1].dispatchEvent(new TapTouchHandlerEvent(x, y, 50));
};

const settle = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
        await new Promise(resolve => {
            setTimeout(resolve, 0);
        });
    }
};

describe("MapEngine", () => {
    beforeEach(() => {
        layerManagers.length = 0;
        touchHandlers.length = 0;
        vi.stubGlobal("ResizeObserver", function () {
            return {observe: () => undefined, disconnect: () => undefined};
        });
        // Painting needs a real canvas
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("keeps client structures and the segment selection across map updates", async () => {
        const engine = createEngine();
        const layerManager = layerManagers[0];
        const zone = new ZoneClientStructure(10, 10, 20, 20, true);
        const updatedMap = {...map, metaData: {...map.metaData, nonce: "second"}};

        engine.setMap(map);
        engine.addClientStructure(zone);
        engine.setSelectedSegments(["3", "1"], true);
        await settle();

        engine.setMap(updatedMap);
        await settle();

        expect(engine.getClientStructures()).toEqual([zone]);
        expect(engine.getSelectedSegments()).toEqual(["3", "1"]);
        expect(layerManager.setSelectedSegmentIds).toHaveBeenLastCalledWith(["3", "1"]);
        expect(layerManager.draw).toHaveBeenLastCalledWith(updatedMap, "dark");

        engine.destroy();
    });

    it("terminates the layer worker when destroyed", () => {
        const engine = createEngine();

        engine.destroy();

        expect(layerManagers[0].destroy).toHaveBeenCalledTimes(1);
    });

    it("reports a tap on a segment with its id and the map coordinates", () => {
        const engine = createEngine();
        const onSegment = vi.fn();
        const onMap = vi.fn();
        engine.on("tap-segment", onSegment);
        engine.on("tap-map", onMap);
        engine.setMap(map);

        tap(695.4, 680.7);

        expect(onSegment).toHaveBeenCalledWith("3");
        expect(onMap).toHaveBeenCalledWith({x: 695.4, y: 680.7});

        engine.destroy();
    });

    it("reports a tap outside every segment only as a map tap", () => {
        const engine = createEngine();
        const onSegment = vi.fn();
        const onMap = vi.fn();
        engine.on("tap-segment", onSegment);
        engine.on("tap-map", onMap);
        engine.setMap(map);

        tap(5, 5);

        expect(onSegment).not.toHaveBeenCalled();
        expect(onMap).toHaveBeenCalledWith({x: 5, y: 5});

        engine.destroy();
    });

    it("stops calling a listener once it unsubscribed", () => {
        const engine = createEngine();
        const onSegment = vi.fn();
        const unsubscribe = engine.on("tap-segment", onSegment);
        engine.setMap(map);

        unsubscribe();
        tap(695.4, 680.7);

        expect(onSegment).not.toHaveBeenCalled();

        engine.destroy();
    });

    it("announces every change to the client structures", () => {
        const engine = createEngine();
        const onChange = vi.fn();
        const zone = new ZoneClientStructure(10, 10, 20, 20, true);
        engine.on("change", onChange);

        engine.addClientStructure(zone);
        engine.removeClientStructure(zone);
        engine.addClientStructure(zone);
        engine.clearClientStructures();

        expect(onChange).toHaveBeenCalledTimes(4);
        expect(engine.getClientStructures()).toEqual([]);

        engine.destroy();
    });
});
