import { afterEach, describe, expect, it } from "vitest";
import { formatUtcTime, localTimeToUtc, utcToLocalTime } from "../dndTime";

const originalTimeZone = process.env.TZ;

describe("DND time conversion", () => {
    afterEach(() => {
        process.env.TZ = originalTimeZone;
    });

    it("round-trips every minute of the day through the local time input", () => {
        const reference = new Date("2026-01-15T12:00:00Z");

        for (let hour = 0; hour < 24; hour++) {
            for (let minute = 0; minute < 60; minute++) {
                const local = utcToLocalTime({hour: hour, minute: minute}, reference);

                expect(local).toMatch(/^\d\d:\d\d$/);
                expect(localTimeToUtc(local, reference)).toEqual({hour: hour, minute: minute});
            }
        }
    });

    it("shows UTC times in the browser's time zone and stores input as UTC", () => {
        process.env.TZ = "Asia/Kolkata";
        const reference = new Date("2026-06-15T12:00:00Z");

        expect(utcToLocalTime({hour: 22, minute: 0}, reference)).toBe("03:30");
        expect(localTimeToUtc("03:30", reference)).toEqual({hour: 22, minute: 0});
        expect(utcToLocalTime({hour: 8, minute: 45}, reference)).toBe("14:15");
        expect(localTimeToUtc("00:10", reference)).toEqual({hour: 18, minute: 40});
    });

    it("ignores an empty time input", () => {
        expect(localTimeToUtc("", new Date())).toBeNull();
    });

    it("formats UTC times like the classic page", () => {
        expect(formatUtcTime({hour: 7, minute: 5})).toBe("07:05");
        expect(formatUtcTime(undefined)).toBe("??:??");
    });
});
