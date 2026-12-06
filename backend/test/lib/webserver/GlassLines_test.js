const assert = require("node:assert");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, afterEach, before, beforeEach, describe, it } = require("node:test");

const Configuration = require("../../../lib/Configuration");
const DEFAULT_SETTINGS = require("../../../lib/res/default_config.json");
const env = require("../../../lib/res/env");
const MapLayer = require("../../../lib/entities/map/MapLayer");
const PointMapEntity = require("../../../lib/entities/map/entities/PointMapEntity");
const RobotRouter = require("../../../lib/webserver/RobotRouter");
const Tools = require("../../../lib/utils/Tools");
const ValetudoMap = require("../../../lib/entities/map/ValetudoMap");
const ValetudoRobot = require("../../../lib/core/ValetudoRobot");
const ValetudoRouter = require("../../../lib/webserver/ValetudoRouter");

async function listen(app) {
    const server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => {
            resolve(s);
        });
    });

    return {server: server, baseUrl: `http://127.0.0.1:${server.address().port}`};
}

function put(url, body) {
    return fetch(url, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body)
    });
}

function floorPixelCount(map) {
    return map.layers.filter(l => {
        return l.type === MapLayer.TYPE.FLOOR;
    }).reduce((sum, l) => {
        return sum + l.dimensions.pixelCount;
    }, 0);
}

class TestRobot extends ValetudoRobot {
    // A square room like the mock robot's: floor pixels 200..800 (5 cm each) framed by walls
    publishMap() {
        const floor = [];
        const wall = [];
        for (let y = 200; y <= 800; y++) {
            for (let x = 200; x <= 800; x++) {
                if (x === 200 || y === 200 || x === 800 || y === 800) {
                    wall.push(x, y);
                } else {
                    floor.push(x, y);
                }
            }
        }

        this.state.map = new ValetudoMap({
            size: {x: 5000, y: 5000},
            pixelSize: 5,
            layers: [
                new MapLayer({type: MapLayer.TYPE.FLOOR, pixels: floor}),
                new MapLayer({type: MapLayer.TYPE.WALL, pixels: wall})
            ],
            entities: [
                new PointMapEntity({type: PointMapEntity.TYPE.CHARGER_LOCATION, points: [1050, 1000]}),
                new PointMapEntity({type: PointMapEntity.TYPE.ROBOT_POSITION, points: [1050, 1050], metaData: {angle: 180}})
            ]
        });
        this.emitMapUpdated();
    }
}

// Splits the room at pixel column 500
const SPLIT_LINE = {x1: 2500, y1: 900, x2: 2500, y2: 4100};

describe("Glass lines endpoints", () => {
    let settings;
    let robot;
    let valetudoRouter;
    let robotRouter;
    let server;
    let baseUrl;
    const url = () => {
        return `${baseUrl}/api/v2/valetudo/config/customizations/map/glass_lines`;
    };

    before(async () => {
        settings = structuredClone(DEFAULT_SETTINGS);
        const config = {
            get: (key) => {
                return settings[key];
            },
            set: (key, val) => {
                settings[key] = val;
            },
            onUpdate: () => {}
        };
        const validator = (req, res, next) => {
            next();
        };

        robot = new TestRobot({config: config, valetudoEventStore: /** @type {any} */ ({raise: () => {}})});
        robot.publishMap();
        valetudoRouter = new ValetudoRouter({config: config, robot: robot, validator: validator});
        robotRouter = new RobotRouter({robot: robot, validator: validator});

        const app = express();
        app.use(express.json());
        app.use("/api/v2/valetudo/", valetudoRouter.getRouter());
        app.use("/api/v2/robot/", robotRouter.getRouter());
        ({server, baseUrl} = await listen(app));
    });

    beforeEach(() => {
        settings.valetudo = structuredClone(DEFAULT_SETTINGS.valetudo);
        robot.refreshMapFilter();
    });

    after(() => {
        valetudoRouter.shutdown();
        robotRouter.shutdown();
        server.close();
    });

    it("returns no lines by default and leaves the map untouched", async () => {
        const res = await fetch(url());

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(await res.json(), {lines: []});
        assert.strictEqual(robot.state.map, robot.state.unfilteredMap);
    });

    it("round-trips the lines", async () => {
        const lines = [SPLIT_LINE, {x1: 0, y1: 0, x2: 100000, y2: 100000}];
        const res = await put(url(), {lines: lines});

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(settings.valetudo.customizations.glassLines, lines);
        assert.deepStrictEqual(await (await fetch(url())).json(), {lines: lines});
    });

    it("stores only the coordinates", async () => {
        await put(url(), {lines: [{...SPLIT_LINE, foo: "bar"}]});

        assert.deepStrictEqual(settings.valetudo.customizations.glassLines, [SPLIT_LINE]);
    });

    it("rejects invalid bodies", async () => {
        const tooMany = Array.from({length: 21}, () => {
            return SPLIT_LINE;
        });
        const invalidBodies = [
            {},
            {lines: null},
            {lines: "line"},
            {lines: {x1: 0, y1: 0, x2: 1, y2: 1}},
            {lines: [null]},
            {lines: [{x1: 0, y1: 0, x2: 1}]},
            {lines: [{x1: 0.5, y1: 0, x2: 1, y2: 1}]},
            {lines: [{x1: -1, y1: 0, x2: 1, y2: 1}]},
            {lines: [{x1: 0, y1: 0, x2: 100001, y2: 1}]},
            {lines: [{x1: "0", y1: 0, x2: 1, y2: 1}]},
            {lines: tooMany}
        ];

        for (const body of invalidBodies) {
            const res = await put(url(), body);

            assert.strictEqual(res.status, 400, JSON.stringify(body).slice(0, 60));
            assert.deepStrictEqual(settings.valetudo.customizations.glassLines, []);
        }
    });

    it("accepts exactly 20 lines", async () => {
        const lines = Array.from({length: 20}, () => {
            return SPLIT_LINE;
        });

        assert.strictEqual((await put(url(), {lines: lines})).status, 200);
    });

    it("filters the current map right away and emits a map update", async () => {
        let mapUpdates = 0;
        const listener = () => {
            mapUpdates++;
        };
        robot.onMapUpdated(listener);

        try {
            const unfiltered = robot.state.unfilteredMap;
            const res = await put(url(), {lines: [SPLIT_LINE]});

            assert.strictEqual(res.status, 200);
            assert.strictEqual(mapUpdates, 1);
            assert.strictEqual(robot.state.unfilteredMap, unfiltered);
            assert.notStrictEqual(robot.state.map, unfiltered);
            assert.ok(floorPixelCount(robot.state.map) < floorPixelCount(unfiltered) * 0.6);

            await put(url(), {lines: []});

            assert.strictEqual(mapUpdates, 2);
            assert.strictEqual(robot.state.map, unfiltered);
        } finally {
            robot.eventEmitter.removeListener(ValetudoRobot.EVENTS.MapUpdated, listener);
        }
    });

    it("serves the filtered map on /state/map and the raw one on /state/map/unfiltered", async () => {
        const rawBefore = await (await fetch(`${baseUrl}/api/v2/robot/state/map/unfiltered`)).json();

        await put(url(), {lines: [SPLIT_LINE]});

        const filtered = await (await fetch(`${baseUrl}/api/v2/robot/state/map`)).json();
        const raw = await (await fetch(`${baseUrl}/api/v2/robot/state/map/unfiltered`)).json();
        const state = await (await fetch(`${baseUrl}/api/v2/robot/state`)).json();

        assert.deepStrictEqual(raw.layers, rawBefore.layers);
        assert.ok(filtered.metaData.totalLayerArea < raw.metaData.totalLayerArea);
        assert.deepStrictEqual(state.map, filtered);
        assert.deepStrictEqual(filtered.entities, raw.entities);
    });

    it("keeps entity changes made through state.map while lines are active", async () => {
        await put(url(), {lines: [SPLIT_LINE]});

        const robotEntity = robot.state.map.entities.find(e => {
            return e.type === "robot_position";
        });
        robotEntity.points = [1100, 1100];
        robot.refreshMapFilter();

        assert.deepStrictEqual(robot.state.map.entities.find(e => {
            return e.type === "robot_position";
        }).points, [1100, 1100]);
    });
});

describe("Configuration glass lines", () => {
    let tmpDir;
    let configPath;
    let previousConfigPath;

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "valetudo-config-"));
        configPath = path.join(tmpDir, "valetudo_config.json");
        previousConfigPath = process.env[env.ConfigPath];
        process.env[env.ConfigPath] = configPath;
    });

    afterEach(() => {
        if (previousConfigPath === undefined) {
            delete process.env[env.ConfigPath];
        } else {
            process.env[env.ConfigPath] = previousConfigPath;
        }
        fs.rmSync(tmpDir, {recursive: true, force: true});
    });

    function writeConfig(customizations) {
        const fileContent = structuredClone(DEFAULT_SETTINGS);
        fileContent.valetudo.customizations = customizations;
        fileContent._version = Tools.GET_VALETUDO_VERSION();
        fs.writeFileSync(configPath, JSON.stringify(fileContent, null, 2));
    }

    it("loads a config file without the key", () => {
        writeConfig({friendlyName: "Robo", segmentColors: {}});

        const config = new Configuration();

        assert.strictEqual(fs.existsSync(configPath + ".backup"), false);
        assert.deepStrictEqual(config.get("valetudo").customizations.glassLines, []);
    });

    it("loads stored lines", () => {
        writeConfig({friendlyName: "Robo", segmentColors: {}, glassLines: [SPLIT_LINE]});

        const config = new Configuration();

        assert.strictEqual(fs.existsSync(configPath + ".backup"), false);
        assert.deepStrictEqual(config.get("valetudo").customizations.glassLines, [SPLIT_LINE]);
    });
});
