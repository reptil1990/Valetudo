import { RefObject, useEffect, useState } from "react";
import { RawMapData, RawMapEntity, RawMapEntityType } from "@api/RawMapData";
import { MapLayerManager } from "@classic/map/MapLayerManager";
import { PathDrawer } from "@classic/map/PathDrawer";
import { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import { clampMapScalingFactorFactor, considerHiDPI } from "@classic/map/utils/helpers";
import { TouchHandler } from "@classic/map/utils/touch_handling/TouchHandler";
import { PanStartTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanStartTouchHandlerEvent";
import { PanMoveTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanMoveTouchHandlerEvent";
import { PanEndTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanEndTouchHandlerEvent";
import { PinchStartTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchStartTouchHandlerEvent";
import { PinchMoveTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchMoveTouchHandlerEvent";
import { PinchEndTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchEndTouchHandlerEvent";
import type { PaletteMode, PointCoordinates } from "@classic/map/utils/types";

export interface MapRendererOptions {
    interactive: boolean;
    paletteMode: PaletteMode;
}

const SCROLL_ZOOM_PER_PIXEL = (1 / 4) / 100;
const SCROLL_SETTLE_MS = 250;

const traceRoundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
};

class MapRenderer {
    private readonly ctxWrapper: Canvas2DContextTrackingWrapper;
    private readonly layerManager = new MapLayerManager();
    private readonly resizeObserver: ResizeObserver;

    private rawMap: RawMapData | undefined;
    private paletteMode: PaletteMode = "dark";
    private drawables: Array<CanvasImageSource> = [];

    // Updates are serialized because the layer canvas is cleared synchronously and refilled by the worker later
    private updateChain: Promise<void> = Promise.resolve();
    private runningUpdates = 0;
    private deferredUpdate = false;

    private sized = false;
    // Until the user pans or zooms, an interactive map keeps fitting itself to its container and to map updates
    private userMoved = false;
    private frame = 0;
    private destroyed = false;

    private activeGesture = false;
    private activeScroll = false;
    private scrollTimeout: ReturnType<typeof setTimeout> | undefined;
    private dragStart: DOMPoint | undefined;
    private lastPinchScale = 1;

    constructor(private readonly canvas: HTMLCanvasElement, private readonly interactive: boolean) {
        this.ctxWrapper = new Canvas2DContextTrackingWrapper(canvas.getContext("2d")!);
        this.applyCanvasSize();

        this.resizeObserver = new ResizeObserver(() => {
            this.onResize();
        });
        this.resizeObserver.observe(canvas);
        document.addEventListener("visibilitychange", this.onVisibilityChange);

        if (interactive) {
            this.registerInteractionHandlers();
        }
    }

    setMap(rawMap: RawMapData, paletteMode: PaletteMode): void {
        this.rawMap = rawMap;
        this.paletteMode = paletteMode;

        if (!this.userMoved) {
            this.fitToMap();
        }

        // Swapping the drawables while the user drags or nobody is looking only causes jank
        if (document.visibilityState !== "visible" || this.activeGesture || this.activeScroll) {
            this.deferredUpdate = true;
        } else {
            this.update();
        }
    }

    destroy(): void {
        this.destroyed = true;

        this.resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", this.onVisibilityChange);
        this.canvas.removeEventListener("wheel", this.onWheel);
        cancelAnimationFrame(this.frame);
        clearTimeout(this.scrollTimeout);

        // MapLayerManager has no teardown of its own; without this, every mount would leave a worker thread behind
        (this.layerManager as unknown as { mapLayerManagerWorker: Worker }).mapLayerManagerWorker.terminate();
    }

    private update(): void {
        const rawMap = this.rawMap!;
        const paletteMode = this.paletteMode;

        this.runningUpdates++;
        this.updateChain = this.updateChain.then(async () => {
            await this.layerManager.draw(rawMap, paletteMode);

            const pathsImage = await PathDrawer.drawPaths({
                pathMapEntities: rawMap.entities.filter(e => {
                    return e.type === RawMapEntityType.Path || e.type === RawMapEntityType.PredictedPath;
                }),
                mapWidth: rawMap.size.x,
                mapHeight: rawMap.size.y,
                pixelSize: rawMap.pixelSize,
                paletteMode: paletteMode,
            });

            this.drawables = [this.layerManager.getCanvas(), pathsImage];
        }).catch(() => {
            /* keep showing the previous drawables */
        }).finally(() => {
            this.runningUpdates--;
            this.requestDraw();
        });
    }

    private flushDeferredUpdate(): void {
        if (
            this.deferredUpdate &&
            !this.activeGesture &&
            !this.activeScroll &&
            document.visibilityState === "visible"
        ) {
            this.deferredUpdate = false;
            this.update();
        }
    }

    private readonly onVisibilityChange = (): void => {
        this.flushDeferredUpdate();
    };

    private applyCanvasSize(): boolean {
        // Ignore the transient zero size of Firefox mobile's URL bar and of hidden containers
        if (this.canvas.clientWidth === 0 || this.canvas.clientHeight === 0) {
            return false;
        }

        this.canvas.width = considerHiDPI(this.canvas.clientWidth);
        this.canvas.height = considerHiDPI(this.canvas.clientHeight);
        this.sized = true;

        return true;
    }

    private onResize(): void {
        if (this.destroyed) {
            return;
        }

        // Resizing a canvas resets its context transform
        const {a, b, c, d, e, f} = this.ctxWrapper.getTransform();

        if (!this.applyCanvasSize()) {
            return;
        }

        if (this.userMoved) {
            this.ctxWrapper.setTransform(a, b, c, d, e, f);
        } else {
            this.fitToMap();
        }

        this.requestDraw();
    }

    private fitToMap(): void {
        const rawMap = this.rawMap;

        if (rawMap === undefined || !this.sized) {
            return;
        }

        const box = {minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity};
        rawMap.layers.forEach(l => {
            box.minX = Math.min(box.minX, l.dimensions.x.min);
            box.minY = Math.min(box.minY, l.dimensions.y.min);
            box.maxX = Math.max(box.maxX, l.dimensions.x.max);
            box.maxY = Math.max(box.maxY, l.dimensions.y.max);
        });

        const width = box.maxX - box.minX;
        const height = box.maxY - box.minY;

        if (!(width > 0 && height > 0)) {
            return;
        }

        const scale = Math.min(
            this.canvas.width / (width * 1.1),
            this.canvas.height / (height * 1.1)
        );

        this.ctxWrapper.setTransform(1, 0, 0, 1, 0, 0);
        this.ctxWrapper.translate(
            (this.canvas.width - width * scale) / 2,
            (this.canvas.height - height * scale) / 2
        );
        this.ctxWrapper.scale(scale, scale);
        this.ctxWrapper.translate(-box.minX, -box.minY);
    }

    private requestDraw(): void {
        if (this.destroyed || this.frame !== 0) {
            return;
        }

        this.frame = requestAnimationFrame(() => {
            this.frame = 0;

            // A running update will request another frame once the layer canvas is complete again
            if (!this.destroyed && this.runningUpdates === 0) {
                this.paint();
            }
        });
    }

    private paint(): void {
        const ctx = this.ctxWrapper.getContext();

        this.ctxWrapper.save();
        this.ctxWrapper.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctxWrapper.restore();

        ctx.imageSmoothingEnabled = false;
        this.drawables.forEach(d => {
            ctx.drawImage(d, 0, 0);
        });
        ctx.imageSmoothingEnabled = true;

        // Markers are drawn in screen space so that they keep their size at every zoom level
        const toScreenSpace = this.ctxWrapper.getTransform();
        this.ctxWrapper.save();
        this.ctxWrapper.setTransform(1, 0, 0, 1, 0, 0);
        this.drawMarkers(ctx, toScreenSpace);
        this.ctxWrapper.restore();
    }

    private drawMarkers(ctx: CanvasRenderingContext2D, toScreenSpace: DOMMatrix): void {
        const rawMap = this.rawMap;

        if (rawMap === undefined) {
            return;
        }

        const style = getComputedStyle(this.canvas);
        const token = (name: string, fallback: string): string => {
            return style.getPropertyValue(name).trim() || fallback;
        };
        const accent = token("--accent", "#3aa0ff");
        const text = token("--text", "#f2f5fa");

        const toScreen = (entity: RawMapEntity): DOMPoint => {
            return new DOMPoint(
                Math.floor(entity.points[0] / rawMap.pixelSize),
                Math.floor(entity.points[1] / rawMap.pixelSize)
            ).matrixTransform(toScreenSpace);
        };

        ctx.save();

        rawMap.entities.filter(e => {
            return e.type === RawMapEntityType.ChargerLocation;
        }).forEach(e => {
            const p = toScreen(e);
            const w = considerHiDPI(16);
            const h = considerHiDPI(11);

            traceRoundedRect(ctx, p.x - w / 2, p.y - h / 2, w, h, considerHiDPI(3));
            ctx.fillStyle = text;
            ctx.fill();
            ctx.lineWidth = considerHiDPI(2);
            ctx.strokeStyle = accent;
            ctx.stroke();
        });

        rawMap.entities.filter(e => {
            return e.type === RawMapEntityType.RobotPosition;
        }).forEach(e => {
            const p = toScreen(e);

            ctx.beginPath();
            ctx.arc(p.x, p.y, considerHiDPI(14), 0, 2 * Math.PI);
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = accent;
            ctx.fill();
            ctx.globalAlpha = 1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, considerHiDPI(7), 0, 2 * Math.PI);
            ctx.fillStyle = accent;
            ctx.fill();
            ctx.lineWidth = considerHiDPI(2);
            ctx.strokeStyle = text;
            ctx.stroke();
        });

        ctx.restore();
    }

    private registerInteractionHandlers(): void {
        const touchHandler = new TouchHandler(this.canvas);

        touchHandler.addEventListener(PanStartTouchHandlerEvent.TYPE, evt => {
            const {x0, y0} = evt as PanStartTouchHandlerEvent;
            this.startGesture(x0, y0);
        });
        touchHandler.addEventListener(PanMoveTouchHandlerEvent.TYPE, evt => {
            const {x1, y1} = evt as PanMoveTouchHandlerEvent;
            this.pan(x1, y1);
        });
        touchHandler.addEventListener(PanEndTouchHandlerEvent.TYPE, () => {
            this.endGesture();
        });

        touchHandler.addEventListener(PinchStartTouchHandlerEvent.TYPE, evt => {
            const {x0, y0} = evt as PinchStartTouchHandlerEvent;
            this.lastPinchScale = 1;
            this.startGesture(x0, y0);
        });
        touchHandler.addEventListener(PinchMoveTouchHandlerEvent.TYPE, evt => {
            this.pinch(evt as PinchMoveTouchHandlerEvent);
        });
        touchHandler.addEventListener(PinchEndTouchHandlerEvent.TYPE, () => {
            this.endGesture();
        });

        this.canvas.addEventListener("wheel", this.onWheel, {passive: false});
    }

    private relativeToCanvas(clientX: number, clientY: number): PointCoordinates {
        const rect = this.canvas.getBoundingClientRect();

        return {
            x: considerHiDPI(clientX - rect.left),
            y: considerHiDPI(clientY - rect.top)
        };
    }

    private startGesture(clientX: number, clientY: number): void {
        // A renderer torn down by StrictMode still receives events from its touch handler on the same canvas
        if (this.destroyed) {
            return;
        }

        const {x, y} = this.relativeToCanvas(clientX, clientY);

        this.dragStart = this.ctxWrapper.mapPointToCurrentTransform(x, y);
        this.activeGesture = true;
    }

    private pan(clientX: number, clientY: number): void {
        if (this.destroyed || this.dragStart === undefined) {
            return;
        }

        const {x, y} = this.relativeToCanvas(clientX, clientY);
        const pt = this.ctxWrapper.mapPointToCurrentTransform(x, y);

        this.userMoved = true;
        this.ctxWrapper.translate(pt.x - this.dragStart.x, pt.y - this.dragStart.y);
        this.requestDraw();
    }

    private pinch(evt: PinchMoveTouchHandlerEvent): void {
        if (this.destroyed || this.dragStart === undefined) {
            return;
        }

        const factor = clampMapScalingFactorFactor(
            this.ctxWrapper.getScaleFactor().scaleX,
            evt.scale / this.lastPinchScale
        );
        this.lastPinchScale = evt.scale;

        const {x, y} = this.relativeToCanvas(evt.x0, evt.y0);
        const center = this.ctxWrapper.mapPointToCurrentTransform(x, y);
        this.ctxWrapper.translate(center.x, center.y);
        this.ctxWrapper.scale(factor, factor);
        this.ctxWrapper.translate(-center.x, -center.y);

        this.pan(evt.x0, evt.y0);
    }

    private endGesture(): void {
        if (this.destroyed) {
            return;
        }

        this.activeGesture = false;
        this.dragStart = undefined;

        this.requestDraw();
        this.flushDeferredUpdate();
    }

    private readonly onWheel = (evt: WheelEvent): void => {
        evt.preventDefault();

        if (this.destroyed) {
            return;
        }

        this.activeScroll = true;
        clearTimeout(this.scrollTimeout);
        this.scrollTimeout = setTimeout(() => {
            this.activeScroll = false;
            this.flushDeferredUpdate();
        }, SCROLL_SETTLE_MS);

        this.userMoved = true;
        const scaledPixels = evt.deltaY * SCROLL_ZOOM_PER_PIXEL;
        const factor = clampMapScalingFactorFactor(
            this.ctxWrapper.getScaleFactor().scaleX,
            evt.deltaY < 0 ? 1 / (1 + scaledPixels) : 1 - scaledPixels
        );

        const pt = this.ctxWrapper.mapPointToCurrentTransform(
            considerHiDPI(evt.offsetX),
            considerHiDPI(evt.offsetY)
        );
        this.ctxWrapper.translate(pt.x, pt.y);
        this.ctxWrapper.scale(factor, factor);
        this.ctxWrapper.translate(-pt.x, -pt.y);

        this.requestDraw();
    };
}

export const useMapRenderer = (
    canvasRef: RefObject<HTMLCanvasElement | null>,
    rawMap: RawMapData,
    options: MapRendererOptions
): void => {
    const {interactive, paletteMode} = options;
    const [renderer, setRenderer] = useState<MapRenderer | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const instance = new MapRenderer(canvas, interactive);
        setRenderer(instance);

        return () => {
            instance.destroy();
        };
    }, [canvasRef, interactive]);

    useEffect(() => {
        renderer?.setMap(rawMap, paletteMode);
    }, [renderer, rawMap, paletteMode]);
};
