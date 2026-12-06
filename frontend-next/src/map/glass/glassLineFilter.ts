import { RawMapData, RawMapEntityType, RawMapLayer, RawMapLayerType } from "@api/RawMapData";
import type { GlassLine } from "@api/types";

// Same values as backend/lib/utils/GlassLineMapFilter.js; both must find the same pixels behind the lines
const START_SEARCH_RADIUS = 6;
const KEPT_WALL_RADIUS = 2;
const GAP_RADIUS = 3;

export interface GlassFilterResult {
    /** Steps from the start per grid cell; -1 where the flood from the dock does not arrive */
    depth: Int32Array;
    maxDepth: number;
    behindFloor: Uint8Array;
    behindWall: Uint8Array;
    /** In cm², like the layers' area */
    removedArea: number;
    totalArea: number;
    width: number;
    height: number;
    /** Map pixel of grid cell 0 */
    offsetX: number;
    offsetY: number;
    /** False without a dock or robot on the floor, in which case nothing is removed */
    hasStart: boolean;
}

const forEachRun = (layer: RawMapLayer, callback: (x: number, y: number, count: number) => void): void => {
    if (layer.pixels.length > 0) {
        for (let i = 0; i < layer.pixels.length; i += 2) {
            callback(layer.pixels[i], layer.pixels[i + 1], 1);
        }
    } else if (layer.compressedPixels !== undefined) {
        const cp = layer.compressedPixels;

        for (let i = 0; i < cp.length; i += 3) {
            callback(cp[i], cp[i + 1], cp[i + 2]);
        }
    }
};

const rasterizeLine = (blocked: Uint8Array, width: number, height: number, x0: number, y0: number, x1: number, y1: number): boolean => {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let any = false;

    for (;;) {
        if (x0 >= 0 && y0 >= 0 && x0 < width && y0 < height) {
            blocked[y0 * width + x0] = 1;
            any = true;
        }
        if (x0 === x1 && y0 === y1) {
            break;
        }

        const e2 = 2 * err;
        if (e2 > -dy) {
            err -= dy;
            x0 += sx;
        }
        if (e2 < dx) {
            err += dx;
            y0 += sy;
        }
    }

    return any;
};

const findStart = (floor: Uint8Array, blocked: Uint8Array, width: number, height: number, cx: number, cy: number): number => {
    let start = -1;
    let best = Infinity;

    for (let y = Math.max(0, cy - START_SEARCH_RADIUS); y <= Math.min(height - 1, cy + START_SEARCH_RADIUS); y++) {
        for (let x = Math.max(0, cx - START_SEARCH_RADIUS); x <= Math.min(width - 1, cx + START_SEARCH_RADIUS); x++) {
            const i = y * width + x;

            if (floor[i] && !blocked[i]) {
                const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);

                if (d < best) {
                    best = d;
                    start = i;
                }
            }
        }
    }

    return start;
};

const dilate = (source: Uint8Array, width: number, height: number, radius: number): Uint8Array => {
    const rows = new Uint8Array(source.length);
    const result = new Uint8Array(source.length);

    for (let y = 0; y < height; y++) {
        const rowStart = y * width;

        for (let x = 0; x < width; x++) {
            if (source[rowStart + x]) {
                rows.fill(1, rowStart + Math.max(0, x - radius), rowStart + Math.min(width - 1, x + radius) + 1);
            }
        }
    }

    for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
            if (rows[y * width + x]) {
                const yEnd = Math.min(height - 1, y + radius);

                for (let yy = Math.max(0, y - radius); yy <= yEnd; yy++) {
                    result[yy * width + x] = 1;
                }
            }
        }
    }

    return result;
};

// The browser twin of the backend's glass line filter, which also keeps the flood depth for the preview
export const computeGlassFilter = (map: RawMapData, lines: GlassLine[]): GlassFilterResult => {
    const pixelSize = map.pixelSize;
    const layers = map.layers ?? [];

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    layers.forEach(layer => {
        forEachRun(layer, (x, y, count) => {
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x + count - 1);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        });
    });

    const empty = minX > maxX || !(pixelSize > 0);
    // One pixel of padding keeps every blocked pixel that can touch a map pixel inside the grid
    const offsetX = empty ? 0 : minX - 1;
    const offsetY = empty ? 0 : minY - 1;
    const width = empty ? 0 : maxX - minX + 3;
    const height = empty ? 0 : maxY - minY + 3;
    const size = width * height;

    const floor = new Uint8Array(size);
    const wall = new Uint8Array(size);
    let floorCount = 0;

    layers.forEach(layer => {
        const target = layer.type === RawMapLayerType.Wall ? wall : floor;

        forEachRun(layer, (x, y, count) => {
            const start = (y - offsetY) * width + x - offsetX;
            target.fill(1, start, start + count);
        });
    });
    for (let i = 0; i < size; i++) {
        floorCount += floor[i];
    }

    const depth = new Int32Array(size).fill(-1);
    const behindFloor = new Uint8Array(size);
    const behindWall = new Uint8Array(size);
    const result: GlassFilterResult = {
        depth: depth,
        maxDepth: 0,
        behindFloor: behindFloor,
        behindWall: behindWall,
        removedArea: 0,
        totalArea: floorCount * pixelSize * pixelSize,
        width: width,
        height: height,
        offsetX: offsetX,
        offsetY: offsetY,
        hasStart: false,
    };

    if (empty) {
        return result;
    }

    const blocked = new Uint8Array(size);
    lines.forEach(line => {
        const x0 = Math.round(line.x1 / pixelSize) - offsetX;
        const y0 = Math.round(line.y1 / pixelSize) - offsetY;
        const x1 = Math.round(line.x2 / pixelSize) - offsetX;
        const y1 = Math.round(line.y2 / pixelSize) - offsetY;

        if (Number.isFinite(x0 + y0 + x1 + y1) && !(x0 === x1 && y0 === y1)) {
            rasterizeLine(blocked, width, height, x0, y0, x1, y1);
        }
    });

    let start = -1;
    for (const type of [RawMapEntityType.ChargerLocation, RawMapEntityType.RobotPosition]) {
        const entity = map.entities?.find(e => e.type === type && e.points?.length >= 2);

        if (entity !== undefined) {
            start = findStart(
                floor,
                blocked,
                width,
                height,
                Math.round(entity.points[0] / pixelSize) - offsetX,
                Math.round(entity.points[1] / pixelSize) - offsetY
            );
        }
        if (start !== -1) {
            break;
        }
    }

    if (start === -1) {
        return result;
    }
    result.hasStart = true;

    const queue = new Int32Array(size);
    let tail = 0;
    depth[start] = 0;
    queue[tail++] = start;

    let d = 0;
    const visit = (n: number): void => {
        if (depth[n] === -1 && floor[n] && !blocked[n]) {
            depth[n] = d;
            queue[tail++] = n;
        }
    };

    for (let head = 0; head < tail; head++) {
        const i = queue[head];
        const x = i % width;
        d = depth[i] + 1;

        if (x > 0) {
            visit(i - 1);
        }
        if (x < width - 1) {
            visit(i + 1);
        }
        if (i >= width) {
            visit(i - width);
        }
        if (i < size - width) {
            visit(i + width);
        }
    }
    result.maxDepth = depth[queue[tail - 1]];

    const reached = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
        reached[i] = depth[i] >= 0 ? 1 : 0;
    }
    const nearKept = dilate(reached, width, height, KEPT_WALL_RADIUS);
    const candidate = new Uint8Array(size);

    for (let i = 0; i < size; i++) {
        if (!blocked[i] && ((floor[i] && !reached[i]) || (wall[i] && !nearKept[i]))) {
            candidate[i] = 1;
        }
    }

    const behind = new Uint8Array(size);
    tail = 0;

    const spread = (i: number, radius: number): void => {
        const x = i % width;
        const y = (i - x) / width;
        const yStart = Math.max(0, y - radius);
        const yEnd = Math.min(height - 1, y + radius);
        const xStart = Math.max(0, x - radius);
        const xEnd = Math.min(width - 1, x + radius);

        for (let yy = yStart; yy <= yEnd; yy++) {
            for (let n = yy * width + xStart, end = yy * width + xEnd; n <= end; n++) {
                if (candidate[n] && !behind[n]) {
                    behind[n] = 1;
                    queue[tail++] = n;
                }
            }
        }
    };

    for (let i = 0; i < size; i++) {
        if (blocked[i]) {
            spread(i, 1);
        }
    }
    for (let head = 0; head < tail; head++) {
        spread(queue[head], GAP_RADIUS);
    }

    let removed = 0;
    for (let i = 0; i < size; i++) {
        if (behind[i]) {
            behindFloor[i] = floor[i];
            behindWall[i] = wall[i];
            removed += floor[i];
        }
    }
    result.removedArea = removed * pixelSize * pixelSize;

    return result;
};
