const assert = require("node:assert");
const { describe, it } = require("node:test");

const MapLayer = require("../../../lib/entities/map/MapLayer");
const PointMapEntity = require("../../../lib/entities/map/entities/PointMapEntity");
const ValetudoMap = require("../../../lib/entities/map/ValetudoMap");
const {filterMap} = require("../../../lib/utils/GlassLineMapFilter");
const {fixtures} = require("./res/GlassLineMapFilter/fixtures.json");

function layerKey(type, segmentId) {
    return type === MapLayer.TYPE.SEGMENT ? `segment:${segmentId}` : type;
}

function charLayerKey(c) {
    if (c === "#") {
        return MapLayer.TYPE.WALL;
    } else if (c === ".") {
        return MapLayer.TYPE.FLOOR;
    } else {
        return `segment:${c}`;
    }
}

function buildMap(fixture) {
    const [ox, oy] = fixture.origin;
    const ps = fixture.pixelSize;
    const pixelsByKey = new Map();

    fixture.grid.forEach((row, y) => {
        [...row].forEach((c, x) => {
            if (c !== " ") {
                const key = charLayerKey(c);
                if (!pixelsByKey.has(key)) {
                    pixelsByKey.set(key, []);
                }
                pixelsByKey.get(key).push(ox + x, oy + y);
            }
        });
    });

    const layers = [...pixelsByKey.entries()].map(([key, pixels]) => {
        if (key.startsWith("segment:")) {
            return new MapLayer({type: MapLayer.TYPE.SEGMENT, pixels: pixels, metaData: {segmentId: key.slice(8), name: `Room ${key.slice(8)}`}});
        }

        return new MapLayer({type: key, pixels: pixels});
    });

    const entities = [];
    if (fixture.charger) {
        entities.push(new PointMapEntity({
            type: PointMapEntity.TYPE.CHARGER_LOCATION,
            points: [(ox + fixture.charger[0]) * ps, (oy + fixture.charger[1]) * ps]
        }));
    }
    if (fixture.robot) {
        entities.push(new PointMapEntity({
            type: PointMapEntity.TYPE.ROBOT_POSITION,
            points: [(ox + fixture.robot[0]) * ps, (oy + fixture.robot[1]) * ps],
            metaData: {angle: 0}
        }));
    }

    return new ValetudoMap({
        size: {x: 5000, y: 5000},
        pixelSize: ps,
        layers: layers,
        entities: entities,
        metaData: {vendorMapId: 7}
    });
}

function buildLines(fixture) {
    const [ox, oy] = fixture.origin;
    const ps = fixture.pixelSize;

    return fixture.lines.map(([x1, y1, x2, y2]) => {
        return {x1: (ox + x1) * ps, y1: (oy + y1) * ps, x2: (ox + x2) * ps, y2: (oy + y2) * ps};
    });
}

function render(fixture, map) {
    const [ox, oy] = fixture.origin;
    const present = new Set();

    for (const layer of map.layers) {
        const key = layerKey(layer.type, layer.metaData.segmentId);
        const pixels = MapLayer.DECOMPRESS_PIXELS(layer.compressedPixels);

        for (let i = 0; i < pixels.length; i += 2) {
            present.add(`${key}|${pixels[i]}|${pixels[i + 1]}`);
        }
    }

    return fixture.grid.map((row, y) => {
        return [...row].map((c, x) => {
            if (c === " ") {
                return " ";
            }

            return present.has(`${charLayerKey(c)}|${ox + x}|${oy + y}`) ? c : "x";
        }).join("");
    });
}

function totalPixels(map) {
    return map.layers.reduce((sum, l) => {
        return sum + l.dimensions.pixelCount;
    }, 0);
}

describe("GlassLineMapFilter", () => {
    for (const fixture of fixtures) {
        it(`fixture: ${fixture.name}`, () => {
            const map = buildMap(fixture);
            const before = JSON.stringify(map);
            const result = filterMap(map, buildLines(fixture));

            assert.deepStrictEqual(render(fixture, result), fixture.expected);
            assert.strictEqual(JSON.stringify(map), before, "input map must not be modified");

            if (JSON.stringify(fixture.expected) === JSON.stringify(fixture.grid)) {
                assert.strictEqual(result, map);
            } else {
                assert.notStrictEqual(result, map);
            }
        });
    }

    it("returns the same object for zero lines", () => {
        const map = buildMap(fixtures[0]);

        assert.strictEqual(filterMap(map, []), map);
        assert.strictEqual(filterMap(map, undefined), map);
    });

    it("recomputes layer metadata and the total area and drops empty layers", () => {
        const fixture = fixtures[0];
        const map = buildMap(fixture);
        const result = filterMap(map, buildLines(fixture));

        const segments = result.layers.filter(l => {
            return l.type === MapLayer.TYPE.SEGMENT;
        });
        assert.deepStrictEqual(segments.map(l => {
            return l.metaData.segmentId;
        }), ["1"]);
        assert.strictEqual(segments[0].metaData.name, "Room 1");

        const wall = result.layers.find(l => {
            return l.type === MapLayer.TYPE.WALL;
        });
        // 40 wall pixels before, 12 removed
        assert.strictEqual(wall.dimensions.pixelCount, 28);
        assert.strictEqual(wall.metaData.area, 28 * 25);
        assert.strictEqual(wall.dimensions.x.min, 100);
        assert.strictEqual(wall.dimensions.x.max, 110);
        assert.notStrictEqual(wall, map.layers.find(l => {
            return l.type === MapLayer.TYPE.WALL;
        }));

        for (const layer of result.layers) {
            assert.strictEqual(layer.metaData.area, layer.dimensions.pixelCount * 25);
        }
        assert.strictEqual(result.metaData.totalLayerArea, totalPixels(result) * 25);
        assert.strictEqual(map.metaData.totalLayerArea, totalPixels(map) * 25);
        assert.strictEqual(result.metaData.vendorMapId, 7);
        assert.strictEqual(result.metaData.version, 2);
        assert.strictEqual(result.entities, map.entities);
        assert.deepStrictEqual(result.size, map.size);
        assert.strictEqual(result.pixelSize, map.pixelSize);
    });

    it("keeps unchanged layers as they are", () => {
        const fixture = fixtures[0];
        const map = buildMap(fixture);
        const result = filterMap(map, buildLines(fixture));
        const room = map.layers.find(l => {
            return l.metaData.segmentId === "1";
        });

        assert.ok(result.layers.includes(room));
    });

    it("survives an empty map, a map without walls and the default map", () => {
        const lines = [{x1: 0, y1: 0, x2: 1000, y2: 1000}];
        const empty = new ValetudoMap({size: {x: 5000, y: 5000}, pixelSize: 5, layers: [], entities: []});
        assert.strictEqual(filterMap(empty, lines), empty);

        const noWalls = buildMap({
            pixelSize: 5,
            origin: [0, 0],
            charger: [1, 1],
            grid: [
                "......",
                "......"
            ]
        });
        const result = filterMap(noWalls, [{x1: 15, y1: 0, x2: 15, y2: 5}]);
        assert.deepStrictEqual(render({origin: [0, 0], grid: ["......", "......"]}, result), ["....xx", "....xx"]);

        const defaultMap = require("../../../lib/res/default_map");
        assert.strictEqual(filterMap(defaultMap, lines), defaultMap);
    });

    it("never throws and passes the unfiltered map on errors", () => {
        const broken = {pixelSize: 5, layers: [{type: "floor", compressedPixels: null}], entities: []};

        assert.strictEqual(filterMap(/** @type {any} */ (broken), [{x1: 0, y1: 0, x2: 100, y2: 100}]), broken);
    });

    it("filters a 1000x1000 map quickly", () => {
        const size = 1000;
        const floor = [];
        const wall = [];

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
                const divider = x === 500 && (y < 400 || y > 600);

                if (border || divider) {
                    wall.push(x, y);
                } else {
                    floor.push(x, y);
                }
            }
        }

        const map = new ValetudoMap({
            size: {x: size * 5, y: size * 5},
            pixelSize: 5,
            layers: [
                new MapLayer({type: MapLayer.TYPE.FLOOR, pixels: floor}),
                new MapLayer({type: MapLayer.TYPE.WALL, pixels: wall})
            ],
            entities: [new PointMapEntity({type: PointMapEntity.TYPE.CHARGER_LOCATION, points: [250 * 5, 500 * 5]})]
        });

        const startedAt = process.hrtime.bigint();
        const result = filterMap(map, [{x1: 500 * 5, y1: 399 * 5, x2: 500 * 5, y2: 601 * 5}]);
        const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

        const resultFloor = result.layers.find(l => {
            return l.type === MapLayer.TYPE.FLOOR;
        });
        // Interior is x 1..998; the left side 1..499 plus the line column itself remains
        assert.strictEqual(resultFloor.dimensions.x.max, 500);
        assert.ok(elapsedMs < 500, `took ${elapsedMs.toFixed(1)} ms`);
        // eslint-disable-next-line no-console
        console.log(`GlassLineMapFilter 1000x1000: ${elapsedMs.toFixed(1)} ms`);
    });
});
