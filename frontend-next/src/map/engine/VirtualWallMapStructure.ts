import MapStructure from "@classic/map/structures/map_structures/MapStructure";
import type { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import { hiDpi, toScreenSpace } from "./mapLook";

export const VIRTUAL_WALL = {
    line: "rgba(239, 68, 68, 0.75)",
    lineWidth: 3,
    handle: "#ffffff",
    handleRing: "rgb(239, 68, 68)",
    handleRadius: 4,
    handleRingWidth: 2,
};

/** Stands in for the classic VirtualWallMapStructure (see the alias in vite.config.ts): today's line, with round handles */
class VirtualWallMapStructure extends MapStructure {
    public static readonly TYPE = "VirtualWallMapStructure";

    private readonly x1: number;
    private readonly y1: number;

    constructor(x0: number, y0: number, x1: number, y1: number) {
        super(x0, y0);

        this.x1 = x1;
        this.y1 = y1;
    }

    draw(ctxWrapper: Canvas2DContextTrackingWrapper, transformationMatrixToScreenSpace: DOMMatrixInit): void {
        const ctx = ctxWrapper.getContext();
        const p0 = toScreenSpace(transformationMatrixToScreenSpace, this.x0, this.y0);
        const p1 = toScreenSpace(transformationMatrixToScreenSpace, this.x1, this.y1);

        ctx.save();

        ctx.strokeStyle = VIRTUAL_WALL.line;
        ctx.lineWidth = hiDpi(VIRTUAL_WALL.lineWidth);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.fillStyle = VIRTUAL_WALL.handle;
        ctx.strokeStyle = VIRTUAL_WALL.handleRing;
        ctx.lineWidth = hiDpi(VIRTUAL_WALL.handleRingWidth);
        [p0, p1].forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, hiDpi(VIRTUAL_WALL.handleRadius), 0, 2 * Math.PI);
            ctx.fill();
            ctx.stroke();
        });

        ctx.restore();
    }
}

export default VirtualWallMapStructure;
