import type { MapOverlay } from "../engine/MapEngine";
import type { GlassFilterResult } from "./glassLineFilter";

// Timings and colours of the approved demo
export const PREVIEW = {
    floodMs: 1800,
    redFadeInMs: 400,
    removeAtMs: 3000,
    removeMs: 700,
    /** Depth steps behind the flood front that are drawn as the white wave */
    frontWidth: 6,
    flood: [63, 182, 255, 0.55],
    front: [255, 255, 255, 0.9],
    behindFloor: [255, 77, 109, 0.75],
    behindWall: [255, 77, 109, 1],
    /** How far the map fades while the flood runs */
    dim: 0.5,
} as const;

export type PreviewPhase = "flood" | "behind" | "removing" | "done";

export interface PreviewFrame {
    phase: PreviewPhase;
    /** Cells up to this depth are flooded */
    front: number;
    /** 0…1: how red the area behind is */
    red: number;
    /** 0…1: how far the area behind has vanished */
    gone: number;
}

export const previewFrame = (elapsedMs: number, maxDepth: number): PreviewFrame => {
    const full = maxDepth + 1;

    if (elapsedMs < PREVIEW.floodMs) {
        return {phase: "flood", front: Math.max(0, elapsedMs) / PREVIEW.floodMs * full, red: 0, gone: 0};
    }
    if (elapsedMs < PREVIEW.removeAtMs) {
        return {phase: "behind", front: full, red: Math.min(1, (elapsedMs - PREVIEW.floodMs) / PREVIEW.redFadeInMs), gone: 0};
    }
    if (elapsedMs < PREVIEW.removeAtMs + PREVIEW.removeMs) {
        return {phase: "removing", front: full, red: 1, gone: (elapsedMs - PREVIEW.removeAtMs) / PREVIEW.removeMs};
    }

    return {phase: "done", front: full, red: 1, gone: 1};
};

const packColor = (rgba: readonly number[]): number => {
    // ImageData is RGBA in memory, which a little-endian Uint32Array reads as ABGR
    return ((Math.round(rgba[3] * 255) << 24) | (rgba[2] << 16) | (rgba[1] << 8) | rgba[0]) >>> 0;
};

const FLOOD = packColor(PREVIEW.flood);
const FRONT = packColor(PREVIEW.front);
const BEHIND_FLOOR = packColor(PREVIEW.behindFloor);
const BEHIND_WALL = packColor(PREVIEW.behindWall);
const OPAQUE = packColor([0, 0, 0, 1]);

/**
 * Plays the preview over the unfiltered map: the flood from the dock, then the area behind the lines turns red
 * and vanishes. Afterwards it keeps that area erased, so the map looks as it will once the lines are saved.
 */
export class GlassPreviewOverlay implements MapOverlay {
    private readonly startedAt: number;
    private frame = 0;
    private stopped = false;

    private grid: { flood: HTMLCanvasElement, red: HTMLCanvasElement, mask: HTMLCanvasElement } | undefined;
    private floodPixels: ImageData | undefined;
    private floodFront = -1;

    // Without animation the preview starts in its end state
    constructor(private readonly result: GlassFilterResult, animate: boolean, now: number = performance.now()) {
        this.startedAt = animate ? now : -Infinity;
    }

    frameAt(now: number): PreviewFrame {
        return previewFrame(now - this.startedAt, this.result.maxDepth);
    }

    // Calls `redraw` on every animation frame until the animation has ended
    start(redraw: () => void): void {
        const tick = (): void => {
            this.frame = 0;
            if (this.stopped) {
                return;
            }

            redraw();
            if (this.frameAt(performance.now()).phase !== "done") {
                this.frame = requestAnimationFrame(tick);
            }
        };

        tick();
    }

    stop(): void {
        this.stopped = true;
        cancelAnimationFrame(this.frame);
    }

    draw(ctx: CanvasRenderingContext2D): void {
        const {width, height, offsetX, offsetY} = this.result;

        if (width === 0 || height === 0 || !this.result.hasStart) {
            return;
        }

        const grid = this.gridCanvases();
        const frame = this.frameAt(performance.now());

        if (frame.phase === "flood" || frame.phase === "behind") {
            ctx.globalCompositeOperation = "destination-out";
            ctx.globalAlpha = PREVIEW.dim;
            ctx.fillRect(offsetX, offsetY, width, height);

            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            this.paintFlood(grid.flood, frame);
            ctx.drawImage(grid.flood, offsetX, offsetY);

            if (frame.red > 0) {
                ctx.globalAlpha = frame.red;
                ctx.drawImage(grid.red, offsetX, offsetY);
            }

            return;
        }

        // The area behind was dimmed with the rest of the map; from there it fades out completely
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = PREVIEW.dim + (1 - PREVIEW.dim) * frame.gone;
        ctx.drawImage(grid.mask, offsetX, offsetY);

        if (frame.gone < 1) {
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1 - frame.gone;
            ctx.drawImage(grid.red, offsetX, offsetY);
        }
    }

    private gridCanvases(): { flood: HTMLCanvasElement, red: HTMLCanvasElement, mask: HTMLCanvasElement } {
        if (this.grid !== undefined) {
            return this.grid;
        }

        const {width, height, behindFloor, behindWall} = this.result;
        const canvas = (): HTMLCanvasElement => {
            const c = document.createElement("canvas");
            c.width = width;
            c.height = height;

            return c;
        };
        const paint = (target: HTMLCanvasElement, colorAt: (i: number) => number): void => {
            const ctx = target.getContext("2d")!;
            const image = ctx.createImageData(width, height);
            const pixels = new Uint32Array(image.data.buffer);

            for (let i = 0; i < pixels.length; i++) {
                pixels[i] = colorAt(i);
            }
            ctx.putImageData(image, 0, 0);
        };

        const red = canvas();
        paint(red, i => (behindWall[i] ? BEHIND_WALL : (behindFloor[i] ? BEHIND_FLOOR : 0)));
        const mask = canvas();
        paint(mask, i => (behindWall[i] || behindFloor[i] ? OPAQUE : 0));

        this.grid = {flood: canvas(), red: red, mask: mask};

        return this.grid;
    }

    private paintFlood(target: HTMLCanvasElement, frame: PreviewFrame): void {
        const front = frame.phase === "flood" ? Math.floor(frame.front) : Infinity;

        if (front === this.floodFront) {
            return;
        }
        this.floodFront = front;

        const ctx = target.getContext("2d")!;
        this.floodPixels = this.floodPixels ?? ctx.createImageData(target.width, target.height);
        const pixels = new Uint32Array(this.floodPixels.data.buffer);
        const depth = this.result.depth;

        for (let i = 0; i < pixels.length; i++) {
            const d = depth[i];

            if (d < 0 || d > front) {
                pixels[i] = 0;
            } else {
                pixels[i] = front - d < PREVIEW.frontWidth ? FRONT : FLOOD;
            }
        }
        ctx.putImageData(this.floodPixels, 0, 0);
    }
}
