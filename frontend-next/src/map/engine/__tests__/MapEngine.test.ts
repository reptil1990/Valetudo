import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawMapData } from "@api/RawMapData";
import { preprocessMap } from "@api/mapUtils";
import ZoneClientStructure from "@classic/map/structures/client_structures/ZoneClientStructure";
import { TapTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/TapTouchHandlerEvent";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { MapEngine } from "../MapEngine";
import SegmentLabelMapStructure from "../SegmentLabelMapStructure";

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
                setSegmentColorOverrides: vi.fn(),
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

const createTapOnlyEngine = (): { engine: MapEngine, canvas: HTMLCanvasElement } => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", {get: () => 400});
    Object.defineProperty(canvas, "clientHeight", {get: () => 300});
    vi.spyOn(canvas, "getContext").mockReturnValue({} as never);

    return {engine: new MapEngine(canvas, {tapOnly: true}), canvas: canvas};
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

    it("reports a tap on a room's pill as a tap on that room, wherever the pill sits", async () => {
        const engine = createEngine();
        const onSegment = vi.fn();
        const onStructure = vi.fn();
        const onMap = vi.fn();
        engine.on("tap-segment", onSegment);
        engine.on("tap-structure", onStructure);
        engine.on("tap-map", onMap);
        engine.setMap(map);
        await settle();
        vi.spyOn(SegmentLabelMapStructure.prototype, "tap").mockImplementation(function (this: SegmentLabelMapStructure) {
            return {stopPropagation: this.id === "1"};
        });

        tap(5, 5);

        expect(onSegment).toHaveBeenCalledTimes(1);
        expect(onSegment).toHaveBeenCalledWith("1");
        expect(onStructure).not.toHaveBeenCalled();
        expect(onMap).toHaveBeenCalledWith({x: 5, y: 5});

        engine.destroy();
    });

    it("hands valid segment colours to the layer renderer and redraws only when they change", async () => {
        const engine = createEngine();
        const layerManager = layerManagers[0];
        engine.setMap(map);
        await settle();
        const drawsBefore = layerManager.draw.mock.calls.length;

        engine.setSegmentColors({"1": "#123456", "99": "#abcdef", "3": "red"});
        await settle();

        expect(layerManager.setSegmentColorOverrides).toHaveBeenLastCalledWith({"1": "#123456", "99": "#abcdef"});
        expect(layerManager.draw.mock.calls.length).toBe(drawsBefore + 1);

        engine.setSegmentColors({"99": "#abcdef", "1": "#123456"});
        await settle();

        expect(layerManager.setSegmentColorOverrides).toHaveBeenCalledTimes(1);
        expect(layerManager.draw.mock.calls.length).toBe(drawsBefore + 1);

        engine.setSegmentColors({});
        await settle();

        expect(layerManager.setSegmentColorOverrides).toHaveBeenLastCalledWith({});
        expect(layerManager.draw.mock.calls.length).toBe(drawsBefore + 2);

        engine.destroy();
    });

    it("turns clicks into taps but leaves dragging and scrolling to the page when only taps are wanted", () => {
        const {engine, canvas} = createTapOnlyEngine();
        const onSegment = vi.fn();
        engine.on("tap-segment", onSegment);
        engine.setMap(map);

        expect(touchHandlers).toHaveLength(0);

        canvas.dispatchEvent(new MouseEvent("click", {clientX: 695, clientY: 680}));
        expect(onSegment).toHaveBeenCalledWith("3");

        const wheel = new WheelEvent("wheel", {deltaY: -100, cancelable: true});
        canvas.dispatchEvent(wheel);
        expect(wheel.defaultPrevented).toBe(false);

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

    it("draws an overlay over the map layers and below the client structures, and redraws on request", async () => {
        const frames: FrameRequestCallback[] = [];
        vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
            frames.push(callback);

            return frames.length;
        });
        const flush = (): void => {
            frames.splice(0).forEach(callback => {
                callback(0);
            });
        };
        const order: string[] = [];
        const ctx = {
            clearRect: vi.fn(),
            drawImage: () => order.push("layers"),
            save: vi.fn(),
            restore: vi.fn(),
        };
        vi.spyOn(FakeContextWrapper.prototype, "getContext").mockReturnValue(ctx);

        const engine = createEngine();
        engine.setMapContent({entityFilter: () => false, segmentLabels: false, pathOpacity: 0});
        engine.setMap(map);
        const zone = new ZoneClientStructure(10, 10, 20, 20, true);
        vi.spyOn(zone, "draw").mockImplementation(() => {
            order.push("structure");
        });
        engine.addClientStructure(zone);
        const overlay = {draw: vi.fn(() => order.push("overlay"))};
        engine.setOverlay(overlay);
        await settle();
        flush();

        expect(order).toEqual(["layers", "overlay", "structure"]);
        expect(overlay.draw).toHaveBeenCalledWith(ctx);

        engine.redraw();
        flush();
        expect(overlay.draw).toHaveBeenCalledTimes(2);

        engine.setOverlay(undefined);
        flush();
        expect(overlay.draw).toHaveBeenCalledTimes(2);

        engine.destroy();
    });
});
