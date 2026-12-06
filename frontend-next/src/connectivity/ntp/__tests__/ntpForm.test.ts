import { NTPClientConfiguration } from "@api/types";
import { describe, expect, it } from "vitest";
import { hoursToMs, msToHours, msToSeconds, ntpPayload, ntpStateTitle, secondsToMs, validateNtp } from "../ntpForm";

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
        expect(validateNtp(stored())).toEqual({});
    });

    it("requires a server while enabled", () => {
        expect(validateNtp({...stored(), server: ""}).server).toBe("This field is required");
        expect(validateNtp({...stored(), server: "", enabled: false}).server).toBeUndefined();
    });

    it("keeps port, interval and timeout within the old page's bounds", () => {
        expect(validateNtp({...stored(), port: 0}).port).toBe("Enter a port between 1 and 65535");
        expect(validateNtp({...stored(), port: NaN}).port).toBe("Enter a port between 1 and 65535");
        expect(validateNtp({...stored(), interval: hoursToMs("25")}).interval).toBe("Enter between 1 and 24 hours");
        expect(validateNtp({...stored(), interval: hoursToMs("0")}).interval).toBe("Enter between 1 and 24 hours");
        expect(validateNtp({...stored(), timeout: secondsToMs("4")}).timeout).toBe("Enter between 5 and 60 seconds");
        expect(validateNtp({...stored(), timeout: secondsToMs("61")}).timeout).toBe("Enter between 5 and 60 seconds");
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
