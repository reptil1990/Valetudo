import type { MovementVector } from "./useMovementSampler";

export const MAX_TILT = 25;
export const DEADZONE = 4;
export const MAX_ANGLE = 120; // same limit as the joystick
export const UPDATE_INTERVAL_MS = 100;

export interface Orientation {
    beta: number;
    gamma: number;
}

export const scaleAxis = (delta: number): number => {
    if (Math.abs(delta) < DEADZONE) {
        return 0;
    }

    return Math.sign(delta) * Math.min((Math.abs(delta) - DEADZONE) / (MAX_TILT - DEADZONE), 1);
};

export const tiltToVector = (neutral: Orientation, current: Orientation): MovementVector => {
    // Tilting the top of the phone away from you lowers beta, which means "forward"
    return {
        velocity: scaleAxis(neutral.beta - current.beta),
        angle: scaleAxis(current.gamma - neutral.gamma) * MAX_ANGLE,
    };
};
