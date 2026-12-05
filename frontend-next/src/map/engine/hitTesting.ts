import { RawMapLayer, RawMapLayerType } from "@api/RawMapData";
import type { PointCoordinates } from "@classic/map/utils/types";

export interface SegmentLookup {
    left: number;
    top: number;
    width: number;
    height: number;
    /** Index into `ids` plus one per pixel; 0 means no segment */
    cells: Uint16Array;
    ids: string[];
}

const EMPTY_LOOKUP: SegmentLookup = {left: 0, top: 0, width: 0, height: 0, cells: new Uint16Array(0), ids: []};

// Same result as the layer renderer's lookup, but available right away instead of after the worker
// has finished drawing. Walls are drawn above segments and therefore hide them.
export const createSegmentLookup = (layers: RawMapLayer[]): SegmentLookup => {
    const segments = layers.filter(l => {
        return l.type === RawMapLayerType.Segment && l.metaData.segmentId !== undefined;
    });

    if (segments.length === 0) {
        return EMPTY_LOOKUP;
    }

    const left = Math.min(...segments.map(l => l.dimensions.x.min));
    const top = Math.min(...segments.map(l => l.dimensions.y.min));
    const width = Math.max(...segments.map(l => l.dimensions.x.max)) - left + 1;
    const height = Math.max(...segments.map(l => l.dimensions.y.max)) - top + 1;
    const cells = new Uint16Array(width * height);
    const ids: string[] = [];

    const fill = (pixels: number[], value: number): void => {
        for (let i = 0; i < pixels.length; i += 2) {
            const x = pixels[i] - left;
            const y = pixels[i + 1] - top;

            if (x >= 0 && y >= 0 && x < width && y < height) {
                cells[x + y * width] = value;
            }
        }
    };

    segments.forEach(l => {
        ids.push(l.metaData.segmentId!);
        fill(l.pixels, ids.length);
    });
    layers.filter(l => {
        return l.type === RawMapLayerType.Wall;
    }).forEach(l => {
        fill(l.pixels, 0);
    });

    return {left: left, top: top, width: width, height: height, cells: cells, ids: ids};
};

// `point` is in map pixel space, where a pixel covers [x, x + 1)
export const findSegmentAt = (lookup: SegmentLookup, point: PointCoordinates): string | null => {
    const x = Math.floor(point.x) - lookup.left;
    const y = Math.floor(point.y) - lookup.top;

    if (x < 0 || y < 0 || x >= lookup.width || y >= lookup.height) {
        return null;
    }

    const cell = lookup.cells[x + y * lookup.width];

    return cell === 0 ? null : lookup.ids[cell - 1];
};
