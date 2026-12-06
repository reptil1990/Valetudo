import { afterEach, describe, expect, it, vi } from "vitest";
import type { GlassFilterResult } from "../glassLineFilter";
import { GlassPreviewOverlay, PREVIEW, previewFrame } from "../GlassPreviewOverlay";

const result = {
    depth: new Int32Array([0, 1, 2, -1]),
    maxDepth: 2,
    behindFloor: new Uint8Array([0, 0, 0, 1]),
    behindWall: new Uint8Array(4),
    removedArea: 25,
    totalArea: 100,
    width: 2,
    height: 2,
    offsetX: 0,
    offsetY: 0,
    hasStart: true,
} as GlassFilterResult;

describe("previewFrame", () => {
    it("floods from the dock, turns the area behind red, then removes it", () => {
        expect(previewFrame(0, 9)).toEqual({phase: "flood", front: 0, red: 0, gone: 0});
        expect(previewFrame(PREVIEW.floodMs / 2, 9)).toEqual({phase: "flood", front: 5, red: 0, gone: 0});
        expect(previewFrame(PREVIEW.floodMs + PREVIEW.redFadeInMs / 2, 9)).toEqual({phase: "behind", front: 10, red: 0.5, gone: 0});
        expect(previewFrame(PREVIEW.removeAtMs - 1, 9)).toMatchObject({phase: "behind", red: 1});
        expect(previewFrame(PREVIEW.removeAtMs + PREVIEW.removeMs / 2, 9)).toMatchObject({phase: "removing", gone: 0.5});
        expect(previewFrame(PREVIEW.removeAtMs + PREVIEW.removeMs, 9)).toEqual({phase: "done", front: 10, red: 1, gone: 1});
    });

    it("uses the approved demo's timings", () => {
        expect(PREVIEW.floodMs).toBe(1800);
        expect(PREVIEW.removeAtMs).toBe(3000);
        expect(PREVIEW.removeMs).toBe(700);
    });
});

describe("GlassPreviewOverlay", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts in the end state without animation", () => {
        const overlay = new GlassPreviewOverlay(result, false);

        expect(overlay.frameAt(performance.now()).phase).toBe("done");
    });

    it("redraws on every frame until the animation has ended, then stops asking for frames", () => {
        let now = 1000;
        const frames: FrameRequestCallback[] = [];
        vi.spyOn(performance, "now").mockImplementation(() => now);
        vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
            frames.push(callback);

            return frames.length;
        });
        const redraw = vi.fn();
        const overlay = new GlassPreviewOverlay(result, true);

        overlay.start(redraw);
        expect(overlay.frameAt(now).phase).toBe("flood");
        expect(redraw).toHaveBeenCalledTimes(1);

        now += 2000;
        frames.shift()!(now);
        expect(overlay.frameAt(now).phase).toBe("behind");
        expect(frames).toHaveLength(1);

        now += 2000;
        frames.shift()!(now);
        expect(overlay.frameAt(now).phase).toBe("done");
        expect(redraw).toHaveBeenCalledTimes(3);
        expect(frames).toHaveLength(0);
    });

    it("stops redrawing once stopped", () => {
        const frames: FrameRequestCallback[] = [];
        vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
            frames.push(callback);

            return frames.length;
        });
        vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
        const redraw = vi.fn();
        const overlay = new GlassPreviewOverlay(result, true);

        overlay.start(redraw);
        overlay.stop();
        frames.shift()!(0);

        expect(redraw).toHaveBeenCalledTimes(1);
    });
});
