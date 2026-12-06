import { Timer, ValetudoTimerActionType } from "@api/types";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatTime, toLocalTimer, toUtcTimer } from "../timerTime";

// getTimezoneOffset() is UTC minus local time in minutes: UTC+2 is -120, UTC-5 is 300
const useTimezoneOffset = (offset: number): void => {
    vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(offset);
};

const timer = (dow: number[], hour: number, minute: number): Timer => {
    return {
        id: "t1",
        enabled: true,
        label: "Morning",
        dow: dow,
        hour: hour,
        minute: minute,
        action: {type: ValetudoTimerActionType.FULL_CLEANUP, params: {}},
    };
};

describe("timer time conversion", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("in UTC+2", () => {
        it("stores 23:30 local on Monday as 21:30 UTC on Monday", () => {
            useTimezoneOffset(-120);

            expect(toUtcTimer(timer([1], 23, 30))).toEqual(timer([1], 21, 30));
        });

        it("stores 00:30 local on Monday as 22:30 UTC on Sunday", () => {
            useTimezoneOffset(-120);

            expect(toUtcTimer(timer([1], 0, 30))).toEqual(timer([0], 22, 30));
        });

        it("shows 22:30 UTC on Sunday as 00:30 local on Monday", () => {
            useTimezoneOffset(-120);

            expect(toLocalTimer(timer([0], 22, 30))).toEqual(timer([1], 0, 30));
        });

        it("wraps Saturday forward to Sunday", () => {
            useTimezoneOffset(-120);

            expect(toLocalTimer(timer([6, 3], 23, 0))).toEqual(timer([0, 4], 1, 0));
        });
    });

    describe("in UTC-5", () => {
        it("shows 02:00 UTC on Tuesday as 21:00 local on Monday", () => {
            useTimezoneOffset(300);

            expect(toLocalTimer(timer([2], 2, 0))).toEqual(timer([1], 21, 0));
        });

        it("stores 21:00 local on Monday as 02:00 UTC on Tuesday", () => {
            useTimezoneOffset(300);

            expect(toUtcTimer(timer([1], 21, 0))).toEqual(timer([2], 2, 0));
        });

        it("stores 21:00 local on Saturday as 02:00 UTC on Sunday", () => {
            useTimezoneOffset(300);

            expect(toUtcTimer(timer([6], 21, 0))).toEqual(timer([0], 2, 0));
        });

        it("keeps the day when the time stays within it", () => {
            useTimezoneOffset(300);

            expect(toLocalTimer(timer([1, 5], 14, 45))).toEqual(timer([1, 5], 9, 45));
        });
    });

    it("does not change the timer it was given", () => {
        useTimezoneOffset(-120);
        const original = timer([1], 0, 30);

        toUtcTimer(original);

        expect(original).toEqual(timer([1], 0, 30));
    });

    it("formats hours and minutes with two digits", () => {
        expect(formatTime(6, 5)).toBe("06:05");
        expect(formatTime(23, 30)).toBe("23:30");
    });
});
