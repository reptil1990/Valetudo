const assert = require("node:assert");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, describe, it } = require("node:test");

const mountNextFrontend = require("../../../lib/webserver/mountNextFrontend");

const INDEX_HTML = "<!DOCTYPE html><html><body>next</body></html>";

describe("mountNextFrontend", () => {
    let buildDir;
    let server;
    let baseUrl;

    before(async () => {
        buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "valetudo-next-"));
        fs.writeFileSync(path.join(buildDir, "index.html"), INDEX_HTML);

        const app = express();
        mountNextFrontend(app, buildDir);

        await new Promise(resolve => {
            server = app.listen(0, "127.0.0.1", resolve);
        });
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(() => {
        server.close();
        fs.rmSync(buildDir, { recursive: true, force: true });
    });

    it("serves index.html at /next/", async () => {
        const res = await fetch(`${baseUrl}/next/`);

        assert.strictEqual(res.status, 200);
        assert.strictEqual(await res.text(), INDEX_HTML);
    });

    it("redirects /next to /next/", async () => {
        const res = await fetch(`${baseUrl}/next`, { redirect: "manual" });

        assert.ok(res.status >= 300 && res.status < 400, `unexpected status ${res.status}`);
        assert.strictEqual(res.headers.get("location"), "/next/");
    });

    it("does not throw for a missing build directory", () => {
        assert.doesNotThrow(() => {
            mountNextFrontend(express(), path.join(buildDir, "does-not-exist"));
        });
    });
});
