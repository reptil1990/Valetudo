import { describe, expect, it } from "vitest";
import { DEADZONE, MAX_ANGLE, MAX_TILT, scaleAxis, tiltToVector, UPDATE_INTERVAL_MS } from "../gyroMath";

describe("gyro maths", () => {
    it("uses the constants of the classic gyro input", () => {
        expect(MAX_TILT).toBe(25);
        expect(DEADZONE).toBe(4);
        expect(MAX_ANGLE).toBe(120);
        expect(UPDATE_INTERVAL_MS).toBe(100);
    });

    it.each([
        [0, 0],
        [2, 0],
        [-3.9, 0],
        [4, 0],
        [8.2, 0.2],
        [14.5, 0.5],
        [-14.5, -0.5],
        [25, 1],
        [-25, -1],
        [40, 1],
        [-90, -1],
    ])("scales a tilt of %s° to %s", (delta, expected) => {
        expect(scaleAxis(delta)).toBeCloseTo(expected, 6);
    });

    it.each([
        // neutral beta/gamma, current beta/gamma, velocity, angle
        [{beta: 40, gamma: 0}, {beta: 40, gamma: 0}, 0, 0],
        [{beta: 40, gamma: 0}, {beta: 37, gamma: 3}, 0, 0],
        [{beta: 40, gamma: 0}, {beta: 25.5, gamma: 0}, 0.5, 0],
        [{beta: 40, gamma: 0}, {beta: 54.5, gamma: 0}, -0.5, 0],
        [{beta: 40, gamma: 0}, {beta: 40, gamma: 14.5}, 0, 60],
        [{beta: 40, gamma: 0}, {beta: 40, gamma: -14.5}, 0, -60],
        [{beta: 40, gamma: 5}, {beta: 0, gamma: 60}, 1, 120],
        [{beta: 40, gamma: 5}, {beta: 90, gamma: -60}, -1, -120],
    ])("turns neutral %o and current %o into velocity %s and angle %s", (neutral, current, velocity, angle) => {
        const vector = tiltToVector(neutral, current);

        expect(vector.velocity).toBeCloseTo(velocity, 6);
        expect(vector.angle).toBeCloseTo(angle, 6);
    });
});
