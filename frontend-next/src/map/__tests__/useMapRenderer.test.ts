import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawMapData } from "@api/RawMapData";
import fixtureMap from "../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { useMapCustomizationsQuery } from "@api/hooks";
import { MapEngine } from "../engine/MapEngine";
import { useMapRenderer } from "../useMapRenderer";

interface Transform {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
}

// jsdom has neither DOMMatrix nor a 2D context, so the wrapper only tracks the scale and the last transform
const {FakeContextWrapper} = vi.hoisted(() => {
    class FakeContextWrapper {
        static instances: FakeContextWrapper[] = [];

        transform: Transform = {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0};
        scales: number[] = [];

        constructor() {
            FakeContextWrapper.instances.push(this);
        }

        getTransform(): Transform {
            return {...this.transform};
        }

        setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
            this.transform = {a: a, b: b, c: c, d: d, e: e, f: f};
        }

        translate(dx: number, dy: number): void {
            this.transform = {...this.transform, e: this.transform.e + dx, f: this.transform.f + dy};
        }

        scale(sx: number, sy: number): void {
            this.scales.push(sx);
            this.transform = {...this.transform, a: this.transform.a * sx, d: this.transform.d * sy};
        }

        getScaleFactor(): { scaleX: number, scaleY: number } {
            return {scaleX: this.transform.a, scaleY: this.transform.d};
        }

        mapPointToCurrentTransform(x: number, y: number): { x: number, y: number } {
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

    return {FakeContextWrapper: FakeContextWrapper};
});

vi.mock("@classic/map/utils/Canvas2DContextTrackingWrapper", () => {
    return {Canvas2DContextTrackingWrapper: FakeContextWrapper};
});

vi.mock("@classic/map/MapLayerManager", () => {
    return {
        MapLayerManager: function () {
            return {
                destroy: () => undefined,
                setSelectedSegmentIds: () => undefined,
                setSegmentColorOverrides: () => undefined,
                draw: () => Promise.resolve(),
                getCanvas: () => ({}),
            };
        },
    };
});

vi.mock("@api/hooks", () => {
    return {useMapCustomizationsQuery: vi.fn(() => ({data: undefined}))};
});

vi.mock("@classic/map/PathDrawer", () => {
    return {PathDrawer: {drawPaths: () => Promise.resolve({})}};
});

vi.mock("@classic/map/utils/touch_handling/TouchHandler", () => {
    return {
        // Gestures are simulated with the wheel
        TouchHandler: function () {
            return {addEventListener: () => undefined};
        },
    };
});

let resizeCallback: () => void = () => undefined;
let canvasSize = {width: 400, height: 300};

const map = fixtureMap as unknown as RawMapData;

const createCanvas = (): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", {get: () => canvasSize.width});
    Object.defineProperty(canvas, "clientHeight", {get: () => canvasSize.height});
    vi.spyOn(canvas, "getContext").mockReturnValue({} as never);

    return canvas;
};

const resizeTo = (width: number, height: number): void => {
    canvasSize = {width: width, height: height};
    resizeCallback();
};

const renderRenderer = (interactive: boolean) => {
    const canvas = createCanvas();
    const ref = {current: canvas};
    const hook = renderHook(({rawMap}) => {
        useMapRenderer(ref, rawMap, {interactive: interactive, paletteMode: "dark"});
    }, {initialProps: {rawMap: map}});
    const wrapper = FakeContextWrapper.instances[FakeContextWrapper.instances.length - 1];

    return {canvas: canvas, hook: hook, wrapper: wrapper};
};

describe("useMapRenderer", () => {
    beforeEach(() => {
        FakeContextWrapper.instances = [];
        canvasSize = {width: 400, height: 300};
        // Triggered by hand through resizeTo()
        vi.stubGlobal("ResizeObserver", function (callback: () => void) {
            resizeCallback = callback;

            return {observe: () => undefined, disconnect: () => undefined};
        });
        // Painting needs a real canvas; the transform is all these tests look at
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("gives the engine the room colours of the robot's config once they have loaded", () => {
        const setSegmentColors = vi.spyOn(MapEngine.prototype, "setSegmentColors");
        const {hook} = renderRenderer(false);

        expect(setSegmentColors).not.toHaveBeenCalled();

        vi.mocked(useMapCustomizationsQuery).mockReturnValue({data: {segmentColors: {"16": "#ff7eb6"}}} as never);
        hook.rerender({rawMap: map});

        expect(setSegmentColors).toHaveBeenLastCalledWith({"16": "#ff7eb6"});
        vi.mocked(useMapCustomizationsQuery).mockReturnValue({data: undefined} as never);
    });

    it("keeps fitting the map to a resized container until the user moves it", () => {
        const {wrapper} = renderRenderer(true);
        const initialScale = wrapper.transform.a;
        expect(initialScale).toBeGreaterThan(0);

        resizeTo(800, 600);

        expect(wrapper.transform.a).toBeCloseTo(initialScale * 2);
    });

    it("keeps the user's zoom when the container is resized afterwards", () => {
        const {canvas, wrapper} = renderRenderer(true);

        canvas.dispatchEvent(new WheelEvent("wheel", {deltaY: -100, cancelable: true}));
        const zoomed = wrapper.getTransform();
        const scaleCalls = wrapper.scales.length;

        resizeTo(800, 600);

        expect(wrapper.transform).toEqual(zoomed);
        expect(wrapper.scales).toHaveLength(scaleCalls);
    });

    it("refits on map updates only until the user moves the map", () => {
        const {canvas, hook, wrapper} = renderRenderer(true);

        resizeTo(800, 600);
        hook.rerender({rawMap: {...map}});
        const fittedScale = wrapper.transform.a;
        expect(fittedScale).toBeGreaterThan(0);

        canvas.dispatchEvent(new WheelEvent("wheel", {deltaY: -100, cancelable: true}));
        const zoomed = wrapper.getTransform();
        hook.rerender({rawMap: {...map}});

        expect(wrapper.transform).toEqual(zoomed);
    });

    it("always refits a non-interactive map", () => {
        const {wrapper} = renderRenderer(false);
        const initialScale = wrapper.transform.a;

        resizeTo(200, 150);

        expect(wrapper.transform.a).toBeCloseTo(initialScale / 2);
    });
});
