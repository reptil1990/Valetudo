import { ManualControlCommand } from "@api/types";
import { describe, expect, it } from "vitest";
import { standardMovementCommand } from "../standardCommand";

const ALL: ManualControlCommand[] = ["forward", "backward", "rotate_clockwise", "rotate_counterclockwise"];

describe("standardMovementCommand", () => {
    it.each([
        [{velocity: 0.31, angle: 0}, "forward"],
        [{velocity: 1, angle: 120}, "forward"],
        [{velocity: 0.3, angle: 0}, null],
        [{velocity: -0.31, angle: 0}, "backward"],
        [{velocity: -0.3, angle: 0}, null],
        [{velocity: 0, angle: 31}, "rotate_clockwise"],
        [{velocity: 0, angle: 30}, null],
        [{velocity: 0.2, angle: -31}, "rotate_counterclockwise"],
        [{velocity: 0, angle: -30}, null],
        [{velocity: 0, angle: 0}, null],
    ])("maps %o to %s like the classic page", (vector, expected) => {
        expect(standardMovementCommand(vector, ALL)).toBe(expected);
    });

    it("falls through to the next command when one is not supported", () => {
        expect(standardMovementCommand({velocity: 1, angle: 120}, ["rotate_clockwise"])).toBe("rotate_clockwise");
        expect(standardMovementCommand({velocity: 1, angle: 0}, ["backward"])).toBe(null);
    });
});
