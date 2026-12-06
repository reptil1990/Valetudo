const assert = require("node:assert");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, beforeEach, describe, it } = require("node:test");

const mountFrontends = require("../../../lib/webserver/mountFrontends");
const ValetudoRouter = require("../../../lib/webserver/ValetudoRouter");

const CLASSIC_INDEX = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"/><script src=\"./static/js/main.js\"></script></head><body>classic</body></html>";
const NEXT_INDEX = "<!DOCTYPE html><html><head></head><body>next</body></html>";

async function listen(app) {
    const server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => {
            resolve(s);
        });
    });

    return {server: server, baseUrl: `http://127.0.0.1:${server.address().port}`};
}

describe("mountFrontends", () => {
    let tmpDir;
    let classicBuildDir;
    let nextBuildDir;
    let defaultUi;
    let server;
    let baseUrl;
    let serverWithoutNext;
    let baseUrlWithoutNext;

    before(async () => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "valetudo-frontends-"));
        classicBuildDir = path.join(tmpDir, "classic");
        nextBuildDir = path.join(tmpDir, "next");

        fs.mkdirSync(path.join(classicBuildDir, "static"), {recursive: true});
        fs.writeFileSync(path.join(classicBuildDir, "index.html"), CLASSIC_INDEX);
        fs.writeFileSync(path.join(classicBuildDir, "static", "a.js"), "console.log(1);");
        fs.mkdirSync(nextBuildDir);
        fs.writeFileSync(path.join(nextBuildDir, "index.html"), NEXT_INDEX);

        const app = express();
        app.get("/api/x", (req, res) => {
            res.json({ok: true});
        });
        mountFrontends(app, {classicBuildDir: classicBuildDir, nextBuildDir: nextBuildDir, getDefaultUi: () => {
            return defaultUi;
        }});
        ({server, baseUrl} = await listen(app));

        const appWithoutNext = express();
        mountFrontends(appWithoutNext, {
            classicBuildDir: classicBuildDir,
            nextBuildDir: path.join(tmpDir, "does-not-exist"),
            getDefaultUi: () => {
                return "glass";
            }
        });
        ({server: serverWithoutNext, baseUrl: baseUrlWithoutNext} = await listen(appWithoutNext));
    });

    beforeEach(() => {
        defaultUi = undefined;
    });

    after(() => {
        server.close();
        serverWithoutNext.close();
        fs.rmSync(tmpDir, {recursive: true, force: true});
    });

    it("serves the classic index at / by default", async () => {
        for (const value of [undefined, "classic", "foo"]) {
            defaultUi = value;
            const res = await fetch(`${baseUrl}/`, {redirect: "manual"});

            assert.strictEqual(res.status, 200, `defaultUi ${value}`);
            assert.strictEqual(await res.text(), CLASSIC_INDEX);
        }
    });

    it("redirects / and /index.html to /next/ when glass is selected", async () => {
        defaultUi = "glass";

        for (const url of ["/", "/index.html"]) {
            const res = await fetch(`${baseUrl}${url}`, {redirect: "manual"});

            assert.strictEqual(res.status, 302, url);
            assert.strictEqual(res.headers.get("location"), "/next/");
            assert.strictEqual(res.headers.get("cache-control"), "no-store");
        }
    });

    it("never redirects other paths when glass is selected", async () => {
        defaultUi = "glass";

        for (const url of ["/api/x", "/static/a.js", "/classic/", "/next/"]) {
            const res = await fetch(`${baseUrl}${url}`, {redirect: "manual"});

            assert.strictEqual(res.status, 200, url);
        }
    });

    it("serves the classic index with a base href at /classic/", async () => {
        defaultUi = "glass";
        const res = await fetch(`${baseUrl}/classic/`, {redirect: "manual"});
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.match(res.headers.get("content-type"), /text\/html/);
        assert.strictEqual(body, CLASSIC_INDEX.replace("<head>", "<head><base href=\"/\">"));
    });

    it("serves the new UI at /next/", async () => {
        const res = await fetch(`${baseUrl}/next/`);

        assert.strictEqual(res.status, 200);
        assert.strictEqual(await res.text(), NEXT_INDEX);
    });

    it("serves the classic UI at / when glass is selected but there is no next build", async () => {
        const res = await fetch(`${baseUrlWithoutNext}/`, {redirect: "manual"});

        assert.strictEqual(res.status, 200);
        assert.strictEqual(await res.text(), CLASSIC_INDEX);
    });
});

describe("ValetudoRouter default UI endpoint", () => {
    let settings;
    let router;
    let server;
    let baseUrl;
    const url = () => {
        return `${baseUrl}/api/v2/valetudo/config/interfaces/http/ui`;
    };

    before(async () => {
        settings = {webserver: {port: 80, basicAuth: {enabled: false, username: "", password: ""}, defaultUi: "classic"}};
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

    after(() => {
        router.shutdown();
        server.close();
    });

    it("round-trips the default UI", async () => {
        assert.deepStrictEqual(await (await fetch(url())).json(), {defaultUi: "classic"});

        const putRes = await fetch(url(), {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({defaultUi: "glass"})
        });

        assert.strictEqual(putRes.status, 200);
        assert.strictEqual(settings.webserver.defaultUi, "glass");
        assert.strictEqual(settings.webserver.port, 80);
        assert.deepStrictEqual(await (await fetch(url())).json(), {defaultUi: "glass"});
    });

    it("rejects an invalid default UI", async () => {
        const before = settings.webserver.defaultUi;
        const res = await fetch(url(), {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({defaultUi: "foo"})
        });

        assert.strictEqual(res.status, 400);
        assert.strictEqual(settings.webserver.defaultUi, before);
    });

    it("reports classic for a missing or invalid stored value", async () => {
        for (const value of [undefined, "foo"]) {
            settings.webserver = {...settings.webserver, defaultUi: value};

            assert.deepStrictEqual(await (await fetch(url())).json(), {defaultUi: "classic"});
        }
    });
});
