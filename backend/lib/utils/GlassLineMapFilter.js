const Logger = require("../Logger");
const MapLayer = require("../entities/map/MapLayer");
const PointMapEntity = require("../entities/map/entities/PointMapEntity");
const ValetudoMap = require("../entities/map/ValetudoMap");

/**
 * @typedef {object} GlassLine
 * @property {number} x1 in cm
 * @property {number} y1 in cm
 * @property {number} x2 in cm
 * @property {number} y2 in cm
 */

const START_SEARCH_RADIUS = 6;
const KEPT_WALL_RADIUS = 2;
const GAP_RADIUS = 3;

let errorLogged = false;

/**
 * Removes everything the lidar "saw" behind mirrors, windows and glass doors.
 * Pure: the input map is never modified. Entities are shared with the input map.
 *
 * @param {ValetudoMap} map
 * @param {Array<GlassLine>} lines
 * @returns {ValetudoMap} the input map itself if there is nothing to remove
 */
function filterMap(map, lines) {
    if (!Array.isArray(lines) || lines.length === 0) {
        return map;
    }

    try {
        return applyFilter(map, lines);
    } catch (e) {
        if (!errorLogged) {
            errorLogged = true;
            Logger.warn("Glass line map filter failed. Passing the unfiltered map.", e);
        }

        return map;
    }
}

/**
 * @param {ValetudoMap} map
 * @param {Array<GlassLine>} lines
 * @returns {ValetudoMap}
 */
function applyFilter(map, lines) {
    const pixelSize = map.pixelSize;
    const layers = map.layers ?? [];

    if (!(pixelSize > 0) || layers.length === 0) {
        return map;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const layer of layers) {
        const cp = layer.compressedPixels;

        for (let i = 0; i < cp.length; i += 3) {
            minX = Math.min(minX, cp[i]);
            maxX = Math.max(maxX, cp[i] + cp[i + 2] - 1);
            minY = Math.min(minY, cp[i + 1]);
            maxY = Math.max(maxY, cp[i + 1]);
        }
    }

    if (minX > maxX) {
        return map;
    }

    // One pixel of padding keeps every blocked pixel that can touch a map pixel inside the grid
    const offsetX = minX - 1;
    const offsetY = minY - 1;
    const width = maxX - minX + 3;
    const height = maxY - minY + 3;
    const size = width * height;

    const floor = new Uint8Array(size);
    const wall = new Uint8Array(size);

    for (const layer of layers) {
        const target = layer.type === MapLayer.TYPE.WALL ? wall : floor;
        const cp = layer.compressedPixels;

        for (let i = 0; i < cp.length; i += 3) {
            const start = (cp[i + 1] - offsetY) * width + cp[i] - offsetX;
            target.fill(1, start, start + cp[i + 2]);
        }
    }

    const blocked = new Uint8Array(size);
    let anyBlocked = false;

    for (const line of lines) {
        const x0 = Math.round(line.x1 / pixelSize) - offsetX;
        const y0 = Math.round(line.y1 / pixelSize) - offsetY;
        const x1 = Math.round(line.x2 / pixelSize) - offsetX;
        const y1 = Math.round(line.y2 / pixelSize) - offsetY;

        if (!Number.isFinite(x0 + y0 + x1 + y1) || (x0 === x1 && y0 === y1)) {
            continue;
        }

        anyBlocked = rasterizeLine(blocked, width, height, x0, y0, x1, y1) || anyBlocked;
    }

    if (!anyBlocked) {
        return map;
    }

    let start = -1;
    for (const type of [PointMapEntity.TYPE.CHARGER_LOCATION, PointMapEntity.TYPE.ROBOT_POSITION]) {
        const entity = map.entities?.find(e => {
            return e.type === type && e.points?.length >= 2;
        });

        if (entity) {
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
        return map;
    }

    const reached = new Uint8Array(size);
    const queue = new Int32Array(size);
    let tail = 0;

    reached[start] = 1;
    queue[tail++] = start;

    const visit = (n) => {
        if (!reached[n] && floor[n] && !blocked[n]) {
            reached[n] = 1;
            queue[tail++] = n;
        }
    };

    for (let head = 0; head < tail; head++) {
        const i = queue[head];
        const x = i % width;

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

    const nearKept = dilate(reached, width, height, KEPT_WALL_RADIUS);
    const candidate = new Uint8Array(size);

    for (let i = 0; i < size; i++) {
        if (!blocked[i] && ((floor[i] && !reached[i]) || (wall[i] && !nearKept[i]))) {
            candidate[i] = 1;
        }
    }

    const behind = new Uint8Array(size);
    let behindCount = 0;
    tail = 0;

    const spread = (i, radius) => {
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
                    behindCount++;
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

    if (behindCount === 0) {
        return map;
    }

    const filtered = new ValetudoMap({
        size: map.size,
        pixelSize: pixelSize,
        layers: [],
        entities: [],
        metaData: {...map.metaData}
    });
    // Shared on purpose: robot implementations mutate entities through state.map between two map updates
    filtered.entities = map.entities;

    for (const layer of layers) {
        const cp = layer.compressedPixels;
        let removed = false;

        for (let i = 0; i < cp.length && !removed; i += 3) {
            const rowStart = (cp[i + 1] - offsetY) * width + cp[i] - offsetX;

            for (let k = 0; k < cp[i + 2]; k++) {
                if (behind[rowStart + k]) {
                    removed = true;
                    break;
                }
            }
        }

        if (!removed) {
            filtered.layers.push(layer);
            filtered.metaData.totalLayerArea += layer.metaData.area;

            continue;
        }

        const pixels = [];
        for (let i = 0; i < cp.length; i += 3) {
            const rowStart = (cp[i + 1] - offsetY) * width + cp[i] - offsetX;

            for (let k = 0; k < cp[i + 2]; k++) {
                if (!behind[rowStart + k]) {
                    pixels.push(cp[i] + k, cp[i + 1]);
                }
            }
        }

        if (pixels.length > 0) {
            filtered.addLayer(new MapLayer({
                type: layer.type,
                pixels: pixels,
                metaData: {...layer.metaData}
            }));
        }
    }

    return filtered;
}

/**
 * Bresenham from (x0, y0) to (x1, y1), clipped to the grid
 *
 * @param {Uint8Array} blocked
 * @param {number} width
 * @param {number} height
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @returns {boolean} true if at least one pixel was inside the grid
 */
function rasterizeLine(blocked, width, height, x0, y0, x1, y1) {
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
}

/**
 * Nearest non-blocked floor pixel in the square of ±START_SEARCH_RADIUS around (cx, cy).
 * Ties go to the first one in row-major order.
 *
 * @param {Uint8Array} floor
 * @param {Uint8Array} blocked
 * @param {number} width
 * @param {number} height
 * @param {number} cx
 * @param {number} cy
 * @returns {number} index or -1
 */
function findStart(floor, blocked, width, height, cx, cy) {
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
}

/**
 * Chebyshev dilation, done separably (rows, then columns)
 *
 * @param {Uint8Array} source
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 * @returns {Uint8Array}
 */
function dilate(source, width, height, radius) {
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
}

module.exports = {
    filterMap: filterMap
};
