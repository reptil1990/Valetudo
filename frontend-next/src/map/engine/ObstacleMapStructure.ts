import MapStructure from "@classic/map/structures/map_structures/MapStructure";
import type { StructureInterceptionHandlerResult } from "@classic/map/structures/Structure";
import obstacleIconSVG from "@classic/map/structures/icons/obstacle.svg";
import { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import { calculateBoxAroundPoint, considerHiDPI, isInsideBox } from "@classic/map/utils/helpers";
import type { PointCoordinates } from "@classic/map/utils/types";

const img = new Image();
img.src = obstacleIconSVG;

/**
 * Stands in for the classic ObstacleMapStructure, which opens an MUI dialog (see the alias in vite.config.ts).
 * A tap only stops propagation; the engine reports it as "tap-structure" and the page shows the details.
 */
class ObstacleMapStructure extends MapStructure {
    public static readonly TYPE = "ObstacleMapStructure";

    public readonly label: string | undefined;
    public readonly id: string | undefined;

    constructor(x0: number, y0: number, label?: string, id?: string) {
        super(x0, y0);

        this.label = label;
        this.id = id;
    }

    private getIconSize(scaleFactor: number): { width: number; height: number } {
        return {
            width: considerHiDPI(img.width) / (considerHiDPI(8) / scaleFactor),
            height: considerHiDPI(img.height) / (considerHiDPI(8) / scaleFactor)
        };
    }

    draw(ctxWrapper: Canvas2DContextTrackingWrapper, transformationMatrixToScreenSpace: DOMMatrixInit, scaleFactor: number): void {
        const ctx = ctxWrapper.getContext();
        const p0 = new DOMPoint(this.x0, this.y0).matrixTransform(transformationMatrixToScreenSpace);
        const {width, height} = this.getIconSize(scaleFactor);

        ctx.drawImage(
            this.getOptimizedImage(img, width, height),
            p0.x - width / 2,
            p0.y - height / 2,
            width,
            height
        );

        if (this.label && scaleFactor >= considerHiDPI(28)) {
            ctxWrapper.save();
            this.drawPill(
                ctx,
                p0.x,
                p0.y + height / 2 + 0.25 * scaleFactor,
                [{text: this.label, fontSize: 0.8 * scaleFactor}],
                {baseline: "top"}
            );
            ctxWrapper.restore();
        }
    }

    tap(tappedPoint: PointCoordinates, transformationMatrixToScreenSpace: DOMMatrixInit, scaleFactor: number): StructureInterceptionHandlerResult {
        const p0 = new DOMPoint(this.x0, this.y0).matrixTransform(transformationMatrixToScreenSpace);
        const {width} = this.getIconSize(scaleFactor);

        return {
            stopPropagation: scaleFactor >= considerHiDPI(6) && isInsideBox(tappedPoint, calculateBoxAroundPoint(p0, width / 2))
        };
    }
}

export default ObstacleMapStructure;
