import { RawMapData, RawMapEntity, RawMapEntityType } from "@api/RawMapData";
import { MapLayerManager } from "@classic/map/MapLayerManager";
import { PathDrawer } from "@classic/map/PathDrawer";
import StructureManager from "@classic/map/StructureManager";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import ChargerLocationMapStructure from "@classic/map/structures/map_structures/ChargerLocationMapStructure";
import RobotPositionMapStructure from "@classic/map/structures/map_structures/RobotPositionMapStructure";
import Structure from "@classic/map/structures/Structure";
import { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import { clampMapScalingFactorFactor, considerHiDPI } from "@classic/map/utils/helpers";
import { TouchHandler } from "@classic/map/utils/touch_handling/TouchHandler";
import { PanEndTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanEndTouchHandlerEvent";
import { PanMoveTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanMoveTouchHandlerEvent";
import { PanStartTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PanStartTouchHandlerEvent";
import { PinchEndTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchEndTouchHandlerEvent";
import { PinchMoveTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchMoveTouchHandlerEvent";
import { PinchStartTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/PinchStartTouchHandlerEvent";
import { TapTouchHandlerEvent } from "@classic/map/utils/touch_handling/events/TapTouchHandlerEvent";
import type { PaletteMode, PointCoordinates, SegmentColorOverrides } from "@classic/map/utils/types";
import { createSegmentLookup, findSegmentAt, SegmentLookup } from "./hitTesting";
import { drawCharger, drawRobot, toScreenSpace } from "./mapLook";
import { LAYER_COLORS, MAP_PALETTES, SEGMENT_COLOR_PATTERN } from "./palette";
import SegmentLabelMapStructure from "./SegmentLabelMapStructure";

export type InteractionMode = "view" | "structures";

/** Map coordinates are the map's pixel space, in which structures live */
export interface MapEngineEvents {
    "tap-segment": (segmentId: string) => void;
    "tap-structure": (structure: Structure) => void;
    "tap-map": (point: PointCoordinates) => void;
    /** The client structures were added, removed, moved, resized or deleted */
    "change": () => void;
}

/** What the map shows besides its layers; set by pages that need less than everything */
export interface MapContent {
    /** Entities that become map structures and markers. Default: all */
    entityFilter?: (entity: RawMapEntity) => boolean;
    /** Default: on interactive maps only, because the pills would cover a small preview */
    segmentLabels?: boolean;
    /** 0 hides the paths. Default: 1 */
    pathOpacity?: number;
    /** Also draws the driven path underneath with this stroke width, in map pixels. Default: none */
    coveragePathWidth?: number;
}

/** Drawn over the map layers in map pixel space, below structures and markers */
export interface MapOverlay {
    draw(ctx: CanvasRenderingContext2D): void;
}

export interface MapEngineOptions {
    /** Without interaction the map ignores input and always fits itself to its canvas. Default: true */
    interactive?: boolean;
    /** Interactive, but only taps: no pan or zoom, so that a drag over the map still scrolls the page. Default: false */
    tapOnly?: boolean;
}

type Listeners = { [E in keyof MapEngineEvents]: Set<MapEngineEvents[E]> };

const SCROLL_ZOOM_PER_PIXEL = (1 / 4) / 100;
const SCROLL_SETTLE_MS = 250;

const validSegmentColors = (colors: Record<string, unknown>): SegmentColorOverrides => {
    return Object.fromEntries(Object.entries(colors).filter((entry): entry is [string, string] => {
        return typeof entry[1] === "string" && SEGMENT_COLOR_PATTERN.test(entry[1]);
    }));
};

const sameSegmentColors = (a: SegmentColorOverrides, b: SegmentColorOverrides): boolean => {
    const keys = Object.keys(a);

    return keys.length === Object.keys(b).length && keys.every(k => {
        return Object.prototype.hasOwnProperty.call(b, k) && a[k] === b[k];
    });
};

export class MapEngine {
    private readonly interactive: boolean;
    private readonly tapOnly: boolean;
    private readonly ctxWrapper: Canvas2DContextTrackingWrapper;
    private readonly layerManager = new MapLayerManager(LAYER_COLORS);
    private readonly structureManager = new StructureManager();
    private readonly resizeObserver: ResizeObserver;
    private readonly listeners: Listeners = {
        "tap-segment": new Set(),
        "tap-structure": new Set(),
        "tap-map": new Set(),
        "change": new Set(),
    };

    private rawMap: RawMapData | undefined;
    private paletteMode: PaletteMode = "dark";
    private drawables: Array<CanvasImageSource> = [];
    private segmentLookup: SegmentLookup = createSegmentLookup([]);
    private selectedSegmentIds: string[] = [];
    private showSegmentOrder = false;
    private segmentColors: SegmentColorOverrides = {};
    private interactionMode: InteractionMode = "view";
    private content: MapContent = {};
    private overlay: MapOverlay | undefined;

    // Updates are serialized because the layer canvas is cleared synchronously and refilled by the worker later
    private updateChain: Promise<void> = Promise.resolve();
    private runningUpdates = 0;
    private deferredUpdate = false;

    private sized = false;
    // Until the user pans or zooms, the map keeps fitting itself to its container and to map updates
    private userMoved = false;
    private frame = 0;
    private destroyed = false;

    private activeGesture = false;
    private activeScroll = false;
    private scrollTimeout: ReturnType<typeof setTimeout> | undefined;
    private dragStart: DOMPoint | undefined;
    private lastPoint: PointCoordinates = {x: 0, y: 0};
    private lastPinchScale = 1;
    private structuresMoved = false;

    constructor(private readonly canvas: HTMLCanvasElement, options: MapEngineOptions = {}) {
        this.interactive = options.interactive ?? true;
        this.tapOnly = options.tapOnly ?? false;
        this.ctxWrapper = new Canvas2DContextTrackingWrapper(canvas.getContext("2d")!);
        this.applyCanvasSize();

        this.resizeObserver = new ResizeObserver(() => {
            this.onResize();
        });
        this.resizeObserver.observe(canvas);
        document.addEventListener("visibilitychange", this.onVisibilityChange);

        if (this.interactive && this.tapOnly) {
            this.canvas.addEventListener("click", this.onClick);
        } else if (this.interactive) {
            this.registerInteractionHandlers();
        }
    }

    on<E extends keyof MapEngineEvents>(event: E, callback: MapEngineEvents[E]): () => void {
        const listeners = this.listeners[event] as Set<MapEngineEvents[E]>;
        listeners.add(callback);

        return () => {
            listeners.delete(callback);
        };
    }

    setMap(rawMap: RawMapData): void {
        this.rawMap = rawMap;
        this.structureManager.setPixelSize(rawMap.pixelSize);
        this.segmentLookup = createSegmentLookup(rawMap.layers);

        if (!this.userMoved) {
            this.fitToMap();
        }

        this.scheduleUpdate();
    }

    setPalette(mode: PaletteMode): void {
        if (mode !== this.paletteMode) {
            this.paletteMode = mode;
            this.scheduleUpdate();
        }
    }

    /** Fits the map into view and keeps it fitted until the next pan or zoom */
    fit(): void {
        this.userMoved = false;
        this.fitToMap();
        this.requestDraw();
    }

    setSelectedSegments(ids: string[], showOrder: boolean): void {
        this.selectedSegmentIds = [...ids];
        this.showSegmentOrder = showOrder;

        this.applySegmentSelection();
        this.scheduleUpdate();
    }

    // Fixed colours ("#rrggbb") per segment id; ids without one, unknown ids and invalid colours get the automatic colour
    setSegmentColors(colors: Record<string, string>): void {
        const valid = validSegmentColors(colors);

        if (!sameSegmentColors(valid, this.segmentColors)) {
            this.segmentColors = valid;
            this.layerManager.setSegmentColorOverrides(valid);
            this.scheduleUpdate();
        }
    }

    getSelectedSegments(): string[] {
        return [...this.selectedSegmentIds];
    }

    setMapContent(content: MapContent): void {
        this.content = {...content};
        this.scheduleUpdate();
    }

    setOverlay(overlay: MapOverlay | undefined): void {
        this.overlay = overlay;
        this.requestDraw();
    }

    /** For overlays that animate */
    redraw(): void {
        this.requestDraw();
    }

    setInteractionMode(mode: InteractionMode): void {
        this.interactionMode = mode;

        if (mode === "view" && this.deactivateClientStructures()) {
            this.requestDraw();
        }
    }

    addClientStructure(structure: ClientStructure): void {
        this.structureManager.addClientStructure(structure);
        this.onClientStructuresChanged();
    }

    removeClientStructure(structure: ClientStructure): void {
        if (this.structureManager.getClientStructures().includes(structure)) {
            this.structureManager.removeClientStructure(structure);
            this.onClientStructuresChanged();
        }
    }

    getClientStructures(): ClientStructure[] {
        return [...this.structureManager.getClientStructures()];
    }

    clearClientStructures(): void {
        const structures = this.structureManager.getClientStructures();

        if (structures.length > 0) {
            structures.slice().forEach(s => {
                this.structureManager.removeClientStructure(s);
            });
            this.onClientStructuresChanged();
        }
    }

    /** The centre of the visible area, in map coordinates */
    getViewportCenter(): PointCoordinates {
        const {x, y} = this.ctxWrapper.mapPointToCurrentTransform(this.canvas.width / 2, this.canvas.height / 2);

        return {x: x, y: y};
    }

    convertPixelCoordinatesToCMSpace(point: PointCoordinates): PointCoordinates {
        return this.structureManager.convertPixelCoordinatesToCMSpace(point);
    }

    convertCMCoordinatesToPixelSpace(point: PointCoordinates): PointCoordinates {
        return this.structureManager.convertCMCoordinatesToPixelSpace(point);
    }

    destroy(): void {
        this.destroyed = true;

        this.resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", this.onVisibilityChange);
        this.canvas.removeEventListener("wheel", this.onWheel);
        this.canvas.removeEventListener("click", this.onClick);
        cancelAnimationFrame(this.frame);
        clearTimeout(this.scrollTimeout);
        Object.values(this.listeners).forEach(l => {
            l.clear();
        });

        this.layerManager.destroy();
    }

    private emit<E extends keyof MapEngineEvents>(event: E, ...args: Parameters<MapEngineEvents[E]>): void {
        [...this.listeners[event]].forEach(callback => {
            (callback as (...a: Parameters<MapEngineEvents[E]>) => void)(...args);
        });
    }

    private onClientStructuresChanged(): void {
        this.requestDraw();
        this.emit("change");
    }

    private segmentLabels(): SegmentLabelMapStructure[] {
        return this.structureManager.getMapStructures().filter(s => {
            return s.type === SegmentLabelMapStructure.TYPE;
        }) as SegmentLabelMapStructure[];
    }

    private applySegmentSelection(): void {
        this.segmentLabels().forEach(label => {
            const index = this.selectedSegmentIds.indexOf(label.id);

            label.selected = index >= 0;
            label.topLabel = this.showSegmentOrder && index >= 0 ? String(index + 1) : undefined;
        });

        this.requestDraw();
    }

    private deactivateClientStructures(): boolean {
        let changed = false;

        this.structureManager.getClientStructures().forEach(s => {
            changed = changed || s.active;
            s.active = false;
        });

        return changed;
    }

    private scheduleUpdate(): void {
        if (this.rawMap === undefined) {
            return;
        }

        // Swapping the drawables while the user drags or nobody is looking only causes jank
        if (document.visibilityState !== "visible" || this.activeGesture || this.activeScroll) {
            this.deferredUpdate = true;
        } else {
            this.update();
        }
    }

    private update(): void {
        const rawMap = this.rawMap!;
        const paletteMode = this.paletteMode;
        const selectedSegmentIds = this.selectedSegmentIds;
        const {segmentLabels = this.interactive, pathOpacity = 1, coveragePathWidth} = this.content;
        const palette = MAP_PALETTES[paletteMode];
        const entities = this.visibleEntities(rawMap);

        this.runningUpdates++;
        this.updateChain = this.updateChain.then(async () => {
            this.layerManager.setSelectedSegmentIds(selectedSegmentIds);
            await this.layerManager.draw(rawMap, paletteMode);

            const drawables: Array<CanvasImageSource> = [this.layerManager.getCanvas()];

            // Like the classic coverage map: the driven path with a thick stroke, below the regular paths
            if (coveragePathWidth !== undefined) {
                drawables.push(await PathDrawer.drawPaths({
                    pathMapEntities: rawMap.entities.filter(e => {
                        return e.type === RawMapEntityType.Path;
                    }),
                    mapWidth: rawMap.size.x,
                    mapHeight: rawMap.size.y,
                    pixelSize: rawMap.pixelSize,
                    paletteMode: paletteMode,
                    width: coveragePathWidth,
                }));
            }

            if (pathOpacity > 0) {
                drawables.push(await PathDrawer.drawPaths({
                    pathMapEntities: rawMap.entities.filter(e => {
                        return e.type === RawMapEntityType.Path || e.type === RawMapEntityType.PredictedPath;
                    }),
                    mapWidth: rawMap.size.x,
                    mapHeight: rawMap.size.y,
                    pixelSize: rawMap.pixelSize,
                    paletteMode: paletteMode,
                    color: palette.path,
                    opacity: palette.pathOpacity * pathOpacity,
                }));
            }

            this.drawables = drawables;

            // Only map structures are rebuilt; client structures belong to the user and survive map updates
            this.structureManager.updateMapStructuresFromMapData({...rawMap, entities: entities});
            if (!segmentLabels) {
                this.segmentLabels().forEach(label => {
                    this.structureManager.removeMapStructure(label);
                });
            }
            this.applySegmentSelection();
        }).catch(() => {
            /* keep showing the previous drawables */
        }).finally(() => {
            this.runningUpdates--;
            this.requestDraw();
        });
    }

    private visibleEntities(rawMap: RawMapData): RawMapEntity[] {
        const filter = this.content.entityFilter;

        return filter === undefined ? rawMap.entities : rawMap.entities.filter(filter);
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
        if (this.overlay !== undefined) {
            ctx.save();
            this.overlay.draw(ctx);
            ctx.restore();
        }
        ctx.imageSmoothingEnabled = true;

        // Structures and markers are drawn in screen space so that they keep their size at every zoom level
        const screenTransform = this.ctxWrapper.getTransform();
        const scaleFactor = this.ctxWrapper.getScaleFactor().scaleX;
        const pixelSize = this.structureManager.getPixelSize();
        this.ctxWrapper.save();
        this.ctxWrapper.setTransform(1, 0, 0, 1, 0, 0);

        const style = getComputedStyle(this.canvas);
        const accent = style.getPropertyValue("--accent").trim();
        this.segmentLabels().forEach(label => {
            label.accent = accent || label.accent;
            label.fontFamily = style.fontFamily || label.fontFamily;
        });

        this.structureManager.getMapStructures().forEach(s => {
            // Drawn as markers below
            if (s.type !== RobotPositionMapStructure.TYPE && s.type !== ChargerLocationMapStructure.TYPE) {
                s.draw(this.ctxWrapper, screenTransform, scaleFactor, pixelSize);
            }
        });
        this.drawMarkers(ctx, screenTransform);
        this.structureManager.getClientStructures().forEach(s => {
            s.draw(this.ctxWrapper, screenTransform, scaleFactor, pixelSize);
        });

        this.ctxWrapper.restore();
    }

    private drawMarkers(ctx: CanvasRenderingContext2D, transform: DOMMatrixInit): void {
        const rawMap = this.rawMap;

        if (rawMap === undefined) {
            return;
        }

        const toScreen = (entity: RawMapEntity): PointCoordinates => {
            return toScreenSpace(
                transform,
                Math.floor(entity.points[0] / rawMap.pixelSize),
                Math.floor(entity.points[1] / rawMap.pixelSize)
            );
        };
        const entities = this.visibleEntities(rawMap);

        entities.filter(e => {
            return e.type === RawMapEntityType.ChargerLocation;
        }).forEach(e => {
            const p = toScreen(e);

            drawCharger(ctx, p.x, p.y);
        });

        entities.filter(e => {
            return e.type === RawMapEntityType.RobotPosition;
        }).forEach(e => {
            const p = toScreen(e);

            drawRobot(ctx, p.x, p.y, e.metaData.angle ?? 0);
        });
    }

    private registerInteractionHandlers(): void {
        const touchHandler = new TouchHandler(this.canvas);

        touchHandler.addEventListener(TapTouchHandlerEvent.TYPE, evt => {
            const {x0, y0} = evt as TapTouchHandlerEvent;
            this.onTap(x0, y0);
        });

        touchHandler.addEventListener(PanStartTouchHandlerEvent.TYPE, evt => {
            const {x0, y0} = evt as PanStartTouchHandlerEvent;
            this.startGesture(x0, y0);
        });
        touchHandler.addEventListener(PanMoveTouchHandlerEvent.TYPE, evt => {
            const {x1, y1} = evt as PanMoveTouchHandlerEvent;
            this.onPanMove(x1, y1);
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

    // The browser only clicks after a tap, not after a scroll or a pinch
    private readonly onClick = (evt: MouseEvent): void => {
        this.onTap(evt.clientX, evt.clientY);
    };

    private onTap(clientX: number, clientY: number): void {
        // An engine torn down by StrictMode still receives events from its touch handler on the same canvas
        if (this.destroyed || this.rawMap === undefined) {
            return;
        }

        const tappedPoint = this.relativeToCanvas(clientX, clientY);
        const transform = this.ctxWrapper.getTransform();
        const scaleFactor = this.ctxWrapper.getScaleFactor().scaleX;
        let drawRequested = false;

        // Same order as the classic map: client structures, then map structures, then the map itself
        if (this.interactionMode === "structures") {
            const tapped = this.structureManager.getClientStructures().find(structure => {
                const result = structure.tap(tappedPoint, transform, scaleFactor);
                drawRequested = drawRequested || result.requestDraw === true;

                if (result.stopPropagation && result.deleteMe === true) {
                    this.structureManager.removeClientStructure(structure);
                    this.emit("change");
                }

                return result.stopPropagation;
            });

            if (tapped !== undefined) {
                this.requestDraw();
                this.emit("tap-structure", tapped);

                return;
            }
        }

        const tappedMapStructure = this.structureManager.getMapStructures().find(structure => {
            const result = structure.tap(tappedPoint, transform, scaleFactor);
            drawRequested = drawRequested || result.requestDraw === true;

            return result.stopPropagation;
        });

        // A room's pill stands for its room, wherever the pill sits
        const tappedLabel = tappedMapStructure instanceof SegmentLabelMapStructure ? tappedMapStructure : undefined;

        if (tappedMapStructure !== undefined && tappedLabel === undefined) {
            this.requestDraw();
            this.emit("tap-structure", tappedMapStructure);

            return;
        }

        if (this.interactionMode === "structures" && this.deactivateClientStructures()) {
            drawRequested = true;
        }
        if (drawRequested) {
            this.requestDraw();
        }

        const {x, y} = this.ctxWrapper.mapPointToCurrentTransform(tappedPoint.x, tappedPoint.y);
        const segmentId = tappedLabel?.id ?? findSegmentAt(this.segmentLookup, {x: x, y: y});

        if (segmentId !== null) {
            this.emit("tap-segment", segmentId);
        }
        this.emit("tap-map", {x: x, y: y});
    }

    private startGesture(clientX: number, clientY: number): void {
        if (this.destroyed) {
            return;
        }

        this.lastPoint = this.relativeToCanvas(clientX, clientY);
        this.dragStart = this.ctxWrapper.mapPointToCurrentTransform(this.lastPoint.x, this.lastPoint.y);
        this.activeGesture = true;
        this.structuresMoved = false;
    }

    private onPanMove(clientX: number, clientY: number): void {
        if (this.destroyed || this.dragStart === undefined) {
            return;
        }

        const last = this.lastPoint;
        const current = this.relativeToCanvas(clientX, clientY);
        this.lastPoint = current;

        if (this.interactionMode === "structures" && this.translateClientStructures(last, current)) {
            this.structuresMoved = true;
            this.requestDraw();

            return;
        }

        this.panMap(current);
    }

    private translateClientStructures(last: PointCoordinates, current: PointCoordinates): boolean {
        const transform = this.ctxWrapper.getTransform();
        const scaleFactor = this.ctxWrapper.getScaleFactor().scaleX;
        const pixelSize = this.structureManager.getPixelSize();
        const startCoordinates = this.dragStart!.matrixTransform(this.ctxWrapper.getTransform().invertSelf());

        return this.structureManager.getClientStructures().some(structure => {
            return structure.translate(startCoordinates, last, current, transform, scaleFactor, pixelSize).stopPropagation;
        });
    }

    private panMap(canvasPoint: PointCoordinates): void {
        const pt = this.ctxWrapper.mapPointToCurrentTransform(canvasPoint.x, canvasPoint.y);

        this.userMoved = true;
        this.ctxWrapper.translate(pt.x - this.dragStart!.x, pt.y - this.dragStart!.y);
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

        const point = this.relativeToCanvas(evt.x0, evt.y0);
        const center = this.ctxWrapper.mapPointToCurrentTransform(point.x, point.y);
        this.ctxWrapper.translate(center.x, center.y);
        this.ctxWrapper.scale(factor, factor);
        this.ctxWrapper.translate(-center.x, -center.y);

        this.lastPoint = point;
        this.panMap(point);
    }

    private endGesture(): void {
        if (this.destroyed) {
            return;
        }

        this.activeGesture = false;
        this.dragStart = undefined;

        this.structureManager.getClientStructures().forEach(structure => {
            structure.isResizing = false;
            structure.postProcess();
        });
        if (this.structuresMoved) {
            this.structuresMoved = false;
            this.emit("change");
        }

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
