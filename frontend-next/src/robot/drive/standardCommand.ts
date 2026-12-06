import type { ManualControlCommand } from "@api/types";
import type { MovementVector } from "./useMovementSampler";

// Robots without high-resolution control only know four discrete commands; same thresholds as the classic page
export const standardMovementCommand = (vector: MovementVector, supported: ManualControlCommand[]): ManualControlCommand | null => {
    if (vector.velocity > 0.3 && supported.includes("forward")) {
        return "forward";
    } else if (vector.velocity < -0.3 && supported.includes("backward")) {
        return "backward";
    } else if (vector.angle > 30 && supported.includes("rotate_clockwise")) {
        return "rotate_clockwise";
    } else if (vector.angle < -30 && supported.includes("rotate_counterclockwise")) {
        return "rotate_counterclockwise";
    }

    return null;
};
