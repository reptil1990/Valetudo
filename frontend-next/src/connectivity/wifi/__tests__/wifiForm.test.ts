import { describe, expect, it } from "vitest";
import { scanResults, signalLevel, validateWifi, wifiPayload, wifiStateLabel } from "../wifiForm";

describe("wifiPayload", () => {
    it("is the old page's WPA2 PSK payload", () => {
        expect(wifiPayload({ssid: "Home", password: "secret123"})).toEqual({
            ssid: "Home",
            credentials: {type: "wpa2_psk", typeSpecificSettings: {password: "secret123"}},
        });
    });
});

describe("validateWifi", () => {
    it("needs both SSID and password", () => {
        expect(validateWifi({ssid: "Home", password: "secret123"})).toBe(true);
        expect(validateWifi({ssid: "", password: "secret123"})).toBe(false);
        expect(validateWifi({ssid: "Home", password: ""})).toBe(false);
    });
});

describe("signalLevel", () => {
    it.each([
        [undefined, 4], [-55, 4], [-56, 3], [-66, 3], [-67, 2], [-77, 2], [-78, 1], [-88, 1], [-89, 0],
    ])("%s dBm → %s bars", (signal, level) => {
        expect(signalLevel(signal)).toBe(level);
    });
});

describe("scanResults", () => {
    it("drops hidden networks, keeps one entry per SSID and sorts by signal", () => {
        expect(scanResults([
            {bssid: "1", details: {ssid: "Weak", signal: -80}},
            {bssid: "2", details: {}},
            {bssid: "3", details: {ssid: "Strong", signal: -40}},
            {bssid: "4", details: {ssid: "Weak", signal: -70}},
            {bssid: "5", details: {ssid: "Unknown"}},
        ])).toEqual([
            {ssid: "Strong", signal: -40},
            {ssid: "Weak", signal: -70},
            {ssid: "Unknown", signal: undefined},
        ]);
    });
});

describe("wifiStateLabel", () => {
    it("names the connected SSID or the state", () => {
        expect(wifiStateLabel({state: "connected", details: {ssid: "Home"}})).toBe("Home");
        expect(wifiStateLabel({state: "connected", details: {}})).toBe("Unknown SSID");
        expect(wifiStateLabel({state: "not_connected", details: {}})).toBe("Not connected");
        expect(wifiStateLabel({state: "unknown", details: {}})).toBe("Unknown");
    });
});
