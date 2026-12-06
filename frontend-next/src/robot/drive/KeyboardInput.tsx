import React from "react";
import { cx } from "../../components/cx";
import { MAX_ANGLE } from "./gyroMath";
import type { DriveInputProps } from "./Joystick";
import styles from "./KeyboardInput.module.css";

const KEY_MAP: Record<string, string> = {
    arrowup: "w",
    arrowdown: "s",
    arrowleft: "a",
    arrowright: "d",
};

const DRIVE_KEYS = ["w", "a", "s", "d"];

const fromFormField = (event: KeyboardEvent): boolean => {
    return event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement;
};

const driveKey = (event: KeyboardEvent): string | null => {
    const key = event.key.toLowerCase();
    const mapped = KEY_MAP[key] ?? key;

    return DRIVE_KEYS.includes(mapped) ? mapped : null;
};

export const KeyboardInput = ({
    enabled,
    highResolution,
    vector,
    onMove,
    onStop,
}: DriveInputProps & { highResolution: boolean }): React.ReactElement => {
    React.useEffect(() => {
        if (!enabled) {
            return;
        }

        const pressedKeys = new Set<string>();

        const computeState = (): void => {
            let axisY = 0;
            let axisX = 0;

            if (pressedKeys.has("w")) {
                axisY += 1;
            }
            if (pressedKeys.has("s")) {
                axisY -= 1;
            }
            if (pressedKeys.has("a")) {
                axisX -= 1;
            }
            if (pressedKeys.has("d")) {
                axisX += 1;
            }

            if (highResolution) {
                if (axisY !== 0 || axisX !== 0) {
                    const distance = Math.sqrt(axisX * axisX + axisY * axisY);
                    onMove({velocity: axisY / distance, angle: (axisX / distance) * MAX_ANGLE});
                } else {
                    onStop();
                }
            } else if (axisY > 0) {
                onMove({velocity: 1, angle: 0});
            } else if (axisY < 0) {
                onMove({velocity: -1, angle: 0});
            } else if (axisX < 0) {
                onMove({velocity: 0, angle: -MAX_ANGLE});
            } else if (axisX > 0) {
                onMove({velocity: 0, angle: MAX_ANGLE});
            } else {
                onStop();
            }
        };

        const handleKeyDown = (event: KeyboardEvent): void => {
            const key = driveKey(event);
            if (fromFormField(event) || key === null || pressedKeys.has(key)) {
                return;
            }

            event.preventDefault();
            pressedKeys.add(key);
            computeState();
        };

        const handleKeyUp = (event: KeyboardEvent): void => {
            const key = driveKey(event);
            if (fromFormField(event) || key === null) {
                return;
            }

            event.preventDefault();
            pressedKeys.delete(key);
            computeState();
        };

        const handleBlur = (): void => {
            pressedKeys.clear();
            onStop();
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);
        window.addEventListener("blur", handleBlur);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
            window.removeEventListener("blur", handleBlur);
        };
    }, [enabled, highResolution, onMove, onStop]);

    const active = (key: string): boolean => {
        if (!enabled) {
            return false;
        }

        switch (key) {
            case "W":
                return vector.velocity > 0.1;
            case "S":
                return vector.velocity < -0.1;
            case "A":
                return vector.angle < -10;
            default:
                return vector.angle > 10;
        }
    };

    const keyCap = (key: string): React.ReactElement => (
        <span className={cx(styles.key, active(key) && styles.active)}>{key}</span>
    );

    return (
        <div className={cx(styles.keyboard, !enabled && styles.disabled)}>
            <div className={styles.keys} aria-hidden="true">
                <div className={styles.row}>{keyCap("W")}</div>
                <div className={styles.row}>
                    {keyCap("A")}
                    {keyCap("S")}
                    {keyCap("D")}
                </div>
            </div>
            <p className={styles.hint}>Hold W, A, S, D or the arrow keys to drive.</p>
        </div>
    );
};
