import type { RawMapLayerMaterial } from "@api/RawMapData";
import MapStructure from "@classic/map/structures/map_structures/MapStructure";
import type { StructureInterceptionHandlerResult } from "@classic/map/structures/Structure";
import type { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import type { PointCoordinates } from "@classic/map/utils/types";
import { hiDpi, toScreenSpace, traceRoundedRect } from "./mapLook";

export const PILL = {
    height: 28,
    paddingX: 12,
    gap: 8,
    maxNameWidth: 150,
    nameFont: "600 14px",
    areaFont: "500 12px",
    badgeSize: 18,
    badgeGap: 6,
    badgeFont: "700 11px",
    /** Smallest hit target on touch screens */
    minHitSize: 44,
    fill: "rgba(14, 20, 36, 0.62)",
    border: "rgba(255, 255, 255, 0.22)",
    selectedBorder: "rgba(255, 255, 255, 0.45)",
    name: "#ffffff",
    area: "rgba(255, 255, 255, 0.6)",
    selectedArea: "rgba(255, 255, 255, 0.85)",
    shadow: {color: "rgba(0, 0, 0, 0.35)", blur: 10, offsetY: 3},
};

export const DEFAULT_LABEL_FONT_FAMILY = "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, system-ui, sans-serif";

// Locale-independent on purpose: the map shows the same text everywhere
export const formatArea = (area: number): string | undefined => {
    return Number.isFinite(area) && area > 0 ? `${(area / 10000).toFixed(1)} m²` : undefined;
};

const ellipsize = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string => {
    if (ctx.measureText(text).width <= maxWidth) {
        return text;
    }

    let low = 0;
    let high = text.length;
    while (low < high) {
        const mid = Math.ceil((low + high) / 2);

        if (ctx.measureText(`${text.slice(0, mid).trimEnd()}…`).width <= maxWidth) {
            low = mid;
        } else {
            high = mid - 1;
        }
    }

    return `${text.slice(0, low).trimEnd()}…`;
};

/**
 * Stands in for the classic SegmentLabelMapStructure (see the alias in vite.config.ts): a glass pill with the room's
 * name and area instead of the triangle. Its constructor matches the classic one, which StructureManager calls.
 */
class SegmentLabelMapStructure extends MapStructure {
    public static readonly TYPE = "SegmentLabelMapStructure";

    public id: string;
    public selected: boolean;
    public topLabel: string | undefined;
    public name: string | undefined;
    public material: RawMapLayerMaterial | undefined;
    public readonly area: number;
    /** Set by the engine from the page's theme */
    public accent = "#0a6cf5";
    public fontFamily = DEFAULT_LABEL_FONT_FAMILY;

    public readonly active: boolean;
    // Half the size of the last drawn hit area, in canvas pixels around the anchor
    private hitHalfSize: { width: number, height: number } | undefined;

    constructor(
        x0: number,
        y0: number,
        id: string,
        selected: boolean,
        active: boolean,
        area: number,
        name: string | undefined,
        material: RawMapLayerMaterial | undefined
    ) {
        super(x0, y0);

        this.id = id;
        this.selected = selected;
        this.active = active;
        this.area = area;
        this.name = name;
        this.material = material;
    }

    get displayName(): string {
        return this.name?.trim() || `Room ${this.id}`;
    }

    draw(ctxWrapper: Canvas2DContextTrackingWrapper, transformationMatrixToScreenSpace: DOMMatrixInit): void {
        const ctx = ctxWrapper.getContext();
        const p0 = toScreenSpace(transformationMatrixToScreenSpace, this.x0, this.y0);
        const font = (spec: string): string => {
            const [weight, size] = spec.split(" ");

            return `${weight} ${hiDpi(parseFloat(size))}px ${this.fontFamily}`;
        };

        const height = hiDpi(PILL.height);
        const paddingX = hiDpi(PILL.paddingX);
        const badge = this.topLabel !== undefined ? hiDpi(PILL.badgeSize) : 0;
        const paddingLeft = badge > 0 ? (height - badge) / 2 : paddingX;

        ctx.save();

        ctx.font = font(PILL.nameFont);
        const name = ellipsize(ctx, this.displayName, hiDpi(PILL.maxNameWidth));
        const nameWidth = ctx.measureText(name).width;

        const area = formatArea(this.area);
        ctx.font = font(PILL.areaFont);
        const areaWidth = area !== undefined ? ctx.measureText(area).width : 0;

        const width = paddingLeft +
            (badge > 0 ? badge + hiDpi(PILL.badgeGap) : 0) +
            nameWidth +
            (area !== undefined ? hiDpi(PILL.gap) + areaWidth : 0) +
            paddingX;
        const left = p0.x - width / 2;
        const top = p0.y - height / 2;

        this.hitHalfSize = {
            width: Math.max(width, hiDpi(PILL.minHitSize)) / 2,
            height: Math.max(height, hiDpi(PILL.minHitSize)) / 2,
        };

        ctx.save();
        ctx.shadowColor = PILL.shadow.color;
        ctx.shadowBlur = hiDpi(PILL.shadow.blur);
        ctx.shadowOffsetY = hiDpi(PILL.shadow.offsetY);
        traceRoundedRect(ctx, left, top, width, height, height / 2);
        ctx.fillStyle = this.selected ? this.accent : PILL.fill;
        ctx.fill();
        ctx.restore();

        ctx.lineWidth = hiDpi(1);
        ctx.strokeStyle = this.selected ? PILL.selectedBorder : PILL.border;
        ctx.stroke();

        ctx.textBaseline = "middle";
        let x = left + paddingLeft;

        if (badge > 0) {
            ctx.beginPath();
            ctx.arc(x + badge / 2, p0.y, badge / 2, 0, 2 * Math.PI);
            ctx.fillStyle = PILL.name;
            ctx.fill();

            ctx.font = font(PILL.badgeFont);
            ctx.textAlign = "center";
            ctx.fillStyle = this.accent;
            ctx.fillText(this.topLabel!, x + badge / 2, p0.y + hiDpi(0.5));

            x += badge + hiDpi(PILL.badgeGap);
        }

        ctx.textAlign = "left";
        ctx.font = font(PILL.nameFont);
        ctx.fillStyle = PILL.name;
        ctx.fillText(name, x, p0.y + hiDpi(0.5));

        if (area !== undefined) {
            ctx.font = font(PILL.areaFont);
            ctx.fillStyle = this.selected ? PILL.selectedArea : PILL.area;
            ctx.fillText(area, x + nameWidth + hiDpi(PILL.gap), p0.y + hiDpi(1.5));
        }

        ctx.restore();
    }

    tap(tappedPoint: PointCoordinates, transformationMatrixToScreenSpace: DOMMatrixInit): StructureInterceptionHandlerResult {
        if (this.hitHalfSize === undefined) {
            return {stopPropagation: false};
        }

        const p0 = toScreenSpace(transformationMatrixToScreenSpace, this.x0, this.y0);

        return {
            stopPropagation: Math.abs(tappedPoint.x - p0.x) <= this.hitHalfSize.width &&
                Math.abs(tappedPoint.y - p0.y) <= this.hitHalfSize.height
        };
    }
}

export default SegmentLabelMapStructure;
