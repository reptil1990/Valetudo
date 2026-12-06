const assert = require("node:assert");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, afterEach, before, beforeEach, describe, it } = require("node:test");

const Configuration = require("../../../lib/Configuration");
const DEFAULT_SETTINGS = require("../../../lib/res/default_config.json");
const env = require("../../../lib/res/env");
const Tools = require("../../../lib/utils/Tools");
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

describe("ValetudoRouter map customizations endpoint", () => {
    let settings;
    let router;
    let server;
    let baseUrl;
    const url = () => {
        return `${baseUrl}/api/v2/valetudo/config/customizations/map`;
    };

    before(async () => {
        const config = {
            get: (key) => {
                return settings[key];
            },
            set: (key, val) => {
                settings[key] = val;
            },
            onUpdate: () => {}
        };

        router = new ValetudoRouter({config: config, robot: {capabilities: {}}, validator: (req, res, next) => {
            next();
        }});

        const app = express();
        app.use(express.json());
        app.use("/api/v2/valetudo/", router.getRouter());
        ({server, baseUrl} = await listen(app));
    });

    beforeEach(() => {
        settings = {valetudo: structuredClone(DEFAULT_SETTINGS.valetudo)};
    });

    after(() => {
        router.shutdown();
        server.close();
    });

    it("returns an empty map by default", async () => {
        const res = await fetch(url());

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(await res.json(), {segmentColors: {}});
    });

    it("round-trips the segment colours", async () => {
        const segmentColors = {"16": "#4f8cff", "17": "#FFB057"};
        const res = await put(url(), {segmentColors: segmentColors});

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(settings.valetudo.customizations.segmentColors, segmentColors);
        assert.deepStrictEqual(await (await fetch(url())).json(), {segmentColors: segmentColors});
    });

    it("replaces the whole map on PUT", async () => {
        await put(url(), {segmentColors: {"16": "#4f8cff", "17": "#ffb057"}});
        const res = await put(url(), {segmentColors: {"17": "#a78bfa"}});

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(await (await fetch(url())).json(), {segmentColors: {"17": "#a78bfa"}});
    });

    it("rejects invalid bodies", async () => {
        const tooMany = {};
        for (let i = 0; i < 201; i++) {
            tooMany[String(i)] = "#000000";
        }

        const invalidBodies = [
            {segmentColors: {"16": "red"}},
            {segmentColors: {"16": "#fff"}},
            {segmentColors: {"16": 1}},
            {segmentColors: "red"},
            {segmentColors: ["#4f8cff"]},
            {segmentColors: null},
            {foo: "bar"},
            {segmentColors: tooMany}
        ];

        for (const body of invalidBodies) {
            const res = await put(url(), body);

            assert.strictEqual(res.status, 400, JSON.stringify(body).slice(0, 60));
            assert.deepStrictEqual(settings.valetudo.customizations.segmentColors, {});
        }
    });

    it("accepts exactly 200 entries", async () => {
        const segmentColors = {};
        for (let i = 0; i < 200; i++) {
            segmentColors[String(i)] = "#000000";
        }

        assert.strictEqual((await put(url(), {segmentColors: segmentColors})).status, 200);
    });

    it("keeps the segment colours when the friendly name is updated", async () => {
        await put(url(), {segmentColors: {"16": "#4f8cff"}});
        const res = await put(`${baseUrl}/api/v2/valetudo/config/customizations`, {friendlyName: "Robo"});

        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(settings.valetudo.customizations, {
            friendlyName: "Robo",
            segmentColors: {"16": "#4f8cff"},
            glassLines: []
        });
    });
});

describe("Configuration segment colours", () => {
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
        writeConfig({friendlyName: "Robo"});

        const config = new Configuration();

        assert.strictEqual(fs.existsSync(configPath + ".backup"), false);
        assert.deepStrictEqual(config.get("valetudo").customizations, {friendlyName: "Robo", segmentColors: {}, glassLines: []});
    });

    it("loads stored segment colours", () => {
        writeConfig({friendlyName: "Robo", segmentColors: {"16": "#4f8cff"}});

        const config = new Configuration();

        assert.strictEqual(fs.existsSync(configPath + ".backup"), false);
        assert.deepStrictEqual(config.get("valetudo").customizations.segmentColors, {"16": "#4f8cff"});
    });
});
