import LineClientStructure from "@classic/map/structures/client_structures/LineClientStructure";
import { hiDpi } from "../engine/mapLook";

export const GLASS_LINE = {
    line: "#ffd24a",
    lineWidth: 4,
    handle: "#ffffff",
    handleRadius: 5,
    handleRingWidth: 2.5,
};

/** A mirror, window or glass door: a yellow line with white round handles, edited like a virtual wall */
class GlassLineClientStructure extends LineClientStructure {
    public static readonly TYPE = "GlassLineClientStructure";

    constructor(x0: number, y0: number, x1: number, y1: number, active?: boolean) {
        super(x0, y0, x1, y1, active ?? false);
    }

    protected setLineStyle(ctx: CanvasRenderingContext2D): void {
        ctx.strokeStyle = GLASS_LINE.line;
        ctx.lineWidth = hiDpi(GLASS_LINE.lineWidth);
        ctx.lineCap = "round";

        if (this.active) {
            ctx.setLineDash([hiDpi(12), hiDpi(5)]);
        }
    }

    protected drawLine(ctx: CanvasRenderingContext2D, p0: DOMPoint, p1: DOMPoint, scaleFactor: number): void {
        super.drawLine(ctx, p0, p1, scaleFactor);

        // An active line shows the delete and move buttons at its ends instead
        if (!this.active) {
            ctx.setLineDash([]);
            ctx.fillStyle = GLASS_LINE.handle;
            ctx.strokeStyle = GLASS_LINE.line;
            ctx.lineWidth = hiDpi(GLASS_LINE.handleRingWidth);
            [p0, p1].forEach(p => {
                ctx.beginPath();
                ctx.arc(p.x, p.y, hiDpi(GLASS_LINE.handleRadius), 0, 2 * Math.PI);
                ctx.fill();
                ctx.stroke();
            });
        }
    }
}

export default GlassLineClientStructure;
