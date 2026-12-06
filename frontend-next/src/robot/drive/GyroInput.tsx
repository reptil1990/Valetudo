import React from "react";
import { CapsuleButton } from "../../components";
import { cx } from "../../components/cx";
import styles from "./GyroInput.module.css";
import { Orientation, tiltToVector, UPDATE_INTERVAL_MS } from "./gyroMath";
import type { DriveInputProps } from "./Joystick";
import { Lens } from "./Lens";

type PermissionState = "prompt" | "granted" | "denied";

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<"granted" | "denied">;
};

// iOS only delivers orientation events after an explicit permission request
const permissionRequired = (): boolean => {
    return typeof DeviceOrientationEvent !== "undefined" &&
        typeof (DeviceOrientationEvent as DeviceOrientationEventWithPermission).requestPermission === "function";
};

const isLandscape = (): boolean => {
    return window.screen.orientation?.type?.startsWith("landscape") ?? window.innerWidth > window.innerHeight;
};

export const GyroInput = ({enabled, vector, onMove, onStop}: DriveInputProps): React.ReactElement => {
    const [permission, setPermission] = React.useState<PermissionState>(() => {
        return permissionRequired() ? "prompt" : "granted";
    });
    const [sensorAvailable, setSensorAvailable] = React.useState(false);
    const [holding, setHolding] = React.useState(false);
    const [landscape, setLandscape] = React.useState(isLandscape);

    const latestRef = React.useRef<Orientation | null>(null);
    const neutralRef = React.useRef<Orientation | null>(null);
    const lastUpdateRef = React.useRef(0);

    const stopHold = React.useCallback((): void => {
        neutralRef.current = null;
        setHolding(false);
        onStop();
    }, [onStop]);

    React.useEffect(() => {
        if (permission !== "granted") {
            return;
        }

        const handleOrientation = (event: DeviceOrientationEvent): void => {
            if (event.beta === null || event.gamma === null) {
                return;
            }

            const orientation = {beta: event.beta, gamma: event.gamma};
            if (latestRef.current === null) {
                setSensorAvailable(true);
            }
            latestRef.current = orientation;

            const neutral = neutralRef.current;
            const now = Date.now();
            if (neutral === null || now - lastUpdateRef.current < UPDATE_INTERVAL_MS) {
                return;
            }
            lastUpdateRef.current = now;

            onMove(tiltToVector(neutral, orientation));
        };

        window.addEventListener("deviceorientation", handleOrientation);

        return () => {
            window.removeEventListener("deviceorientation", handleOrientation);
        };
    }, [permission, onMove]);

    React.useEffect(() => {
        const handleResize = (): void => {
            setLandscape(isLandscape());
        };

        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    React.useEffect(() => {
        if (!enabled || landscape) {
            stopHold();
        }
    }, [enabled, landscape, stopHold]);

    const requestPermission = async (): Promise<void> => {
        try {
            const result = await (DeviceOrientationEvent as DeviceOrientationEventWithPermission).requestPermission!();
            setPermission(result === "granted" ? "granted" : "denied");
        } catch {
            setPermission("denied");
        }
    };

    if (!window.isSecureContext) {
        return <p className={styles.error}>Gyro control requires Valetudo to be opened via HTTPS.</p>;
    }

    if (typeof DeviceOrientationEvent === "undefined") {
        return <p className={styles.error}>This browser does not provide motion sensor data.</p>;
    }

    if (permission === "prompt") {
        return (
            <CapsuleButton variant="primary" size="lg" onClick={() => void requestPermission()}>
                Allow motion sensor access
            </CapsuleButton>
        );
    }

    if (permission === "denied") {
        return (
            <p className={styles.error}>
                Motion sensor access was denied. Allow it in the browser settings and reload the page.
            </p>
        );
    }

    if (!sensorAvailable) {
        return <p className={styles.hint}>Waiting for motion sensor data…</p>;
    }

    return (
        <div className={styles.gyro}>
            <Lens vector={vector} active={holding} disabled={!enabled} className={styles.lens}/>

            {landscape ? (
                <p className={styles.hint}>Hold the phone in portrait orientation.</p>
            ) : (
                <>
                    <button
                        type="button"
                        className={cx(styles.hold, holding && styles.holding)}
                        disabled={!enabled}
                        onPointerDown={event => {
                            if (!enabled || landscape || latestRef.current === null) {
                                return;
                            }

                            event.currentTarget.setPointerCapture?.(event.pointerId);
                            neutralRef.current = latestRef.current;
                            lastUpdateRef.current = 0;
                            setHolding(true);
                        }}
                        onPointerUp={stopHold}
                        onPointerCancel={stopHold}
                        onLostPointerCapture={stopHold}
                        onContextMenu={event => event.preventDefault()}
                    >
                        {holding ? "Tilt to drive" : "Hold to drive"}
                    </button>
                    <p className={styles.hint}>Releasing stops the robot immediately.</p>
                </>
            )}
        </div>
    );
};
