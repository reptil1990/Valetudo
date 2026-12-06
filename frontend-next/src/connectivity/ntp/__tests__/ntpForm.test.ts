import { NTPClientConfiguration } from "@api/types";
import { describe, expect, it } from "vitest";
import { hoursToMs, msToHours, msToSeconds, ntpHints, ntpPayload, ntpStateTitle, secondsToMs, validateNtp } from "../ntpForm";

const stored = (): NTPClientConfiguration => {
    return {enabled: true, server: "valetudo.pool.ntp.org", port: 123, interval: 28_800_000, timeout: 10_000};
};

describe("NTP unit conversion", () => {
    it("shows the interval in hours and the timeout in seconds", () => {
        expect(msToHours(28_800_000)).toBe("8");
        expect(msToSeconds(10_000)).toBe("10");
        expect(msToHours(NaN)).toBe("");
    });

    it("stores what was typed in milliseconds", () => {
        expect(hoursToMs("12")).toBe(43_200_000);
        expect(secondsToMs("30")).toBe(30_000);
        expect(hoursToMs("")).toBeNaN();
    });
});

describe("validateNtp", () => {
    it("accepts the stored configuration", () => {
        expect(validateNtp(stored(), stored())).toEqual({});
    });

    it("does not block an empty server, which the robot accepts", () => {
        expect(validateNtp({...stored(), server: ""}, stored())).toEqual({});
    });

    it("keeps typed port, interval and timeout within the old page's bounds", () => {
        expect(validateNtp({...stored(), port: 0}, stored()).port).toBe("Enter a port between 1 and 65535");
        expect(validateNtp({...stored(), port: NaN}, stored()).port).toBe("Enter a port between 1 and 65535");
        expect(validateNtp({...stored(), interval: hoursToMs("25")}, stored()).interval).toBe("Enter between 1 and 24 hours");
        expect(validateNtp({...stored(), interval: hoursToMs("0")}, stored()).interval).toBe("Enter between 1 and 24 hours");
        expect(validateNtp({...stored(), timeout: secondsToMs("4")}, stored()).timeout).toBe("Enter between 5 and 60 seconds");
        expect(validateNtp({...stored(), timeout: secondsToMs("61")}, stored()).timeout).toBe("Enter between 5 and 60 seconds");
    });

    it("accepts stored values outside those bounds, but never an empty number field", () => {
        const custom = {...stored(), interval: 1_800_000, timeout: 2_000};
        expect(validateNtp(custom, custom)).toEqual({});
        expect(validateNtp({...custom, interval: NaN}, custom).interval).toBe("Enter between 1 and 24 hours");
    });
});

describe("ntpHints", () => {
    it("marks an empty server while enabled without blocking", () => {
        expect(ntpHints({...stored(), server: ""}).server).toBe("This field is required");
        expect(ntpHints({...stored(), server: "", enabled: false})).toEqual({});
        expect(ntpHints({...stored(), server: "fd00::1"})).toEqual({});
    });
});

describe("ntpPayload", () => {
    it("has exactly the old page's fields", () => {
        expect(ntpPayload({...stored(), port: 124})).toEqual({
            enabled: true, server: "valetudo.pool.ntp.org", port: 124, interval: 28_800_000, timeout: 10_000,
        });
    });
});

describe("ntpStateTitle", () => {
    it.each([
        [{__class: "ValetudoNTPClientEnabledState", timestamp: ""}, "Time sync enabled"],
        [{__class: "ValetudoNTPClientDisabledState", timestamp: ""}, "Time sync disabled"],
        [{__class: "ValetudoNTPClientSyncedState", timestamp: "", offset: 3}, "Time sync successful"],
        [{__class: "ValetudoNTPClientErrorState", timestamp: "", type: "name_resolution", message: "x"}, "Error: name_resolution"],
    ] as const)("%o", (state, title) => {
        expect(ntpStateTitle(state)).toBe(title);
    });
});
