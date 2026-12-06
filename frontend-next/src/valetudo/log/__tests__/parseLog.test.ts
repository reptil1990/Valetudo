import { LogLevel } from "@api/types";
import { describe, expect, it } from "vitest";
import { filterLog, parseLog } from "../parseLog";

const RAW = [
    "[2026-12-06T10:00:00.000Z] [INFO] Valetudo starting",
    "[2026-12-06T10:00:01.000Z] [WARN] Something odd",
    "  continued on a second line",
    "[2026-12-06T10:00:02.000Z] [ERROR] MQTT connection failed",
    "[2026-12-06T10:00:03.000Z] [DEBUG] polling",
].join("\n");

describe("parseLog", () => {
    it("parses timestamp, level and content and appends continuation lines", () => {
        const lines = parseLog(RAW);

        expect(lines).toHaveLength(4);
        expect(lines[0]).toEqual({timestamp: new Date("2026-12-06T10:00:00.000Z"), level: LogLevel.info, content: "Valetudo starting"});
        expect(lines[1].level).toBe(LogLevel.warn);
        expect(lines[1].content).toBe("Something odd\n  continued on a second line");
    });

    it("drops leading lines that belong to no entry", () => {
        expect(parseLog("garbage\n[2026-12-06T10:00:00.000Z] [TRACE] x")).toEqual([
            {timestamp: new Date("2026-12-06T10:00:00.000Z"), level: LogLevel.trace, content: "x"},
        ]);
    });

    it("returns nothing for an empty log", () => {
        expect(parseLog("")).toEqual([]);
        expect(parseLog(undefined)).toEqual([]);
    });
});

describe("filterLog", () => {
    const lines = parseLog(RAW);

    it("keeps everything without a filter", () => {
        expect(filterLog(lines, "")).toBe(lines);
    });

    it("matches the content case-insensitively", () => {
        expect(filterLog(lines, "mqtt").map(line => line.content)).toEqual(["MQTT connection failed"]);
    });

    it("matches the level", () => {
        expect(filterLog(lines, "WARN").map(line => line.level)).toEqual([LogLevel.warn]);
    });

    it("matches continuation lines", () => {
        expect(filterLog(lines, "SECOND LINE")).toHaveLength(1);
    });

    it("returns nothing when nothing matches", () => {
        expect(filterLog(lines, "nope")).toEqual([]);
    });
});
