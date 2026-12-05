import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Typography, useTheme } from "@mui/material";
import { useVirtualController } from "./VirtualController";

const MAX_TILT = 25;
const DEADZONE = 4;
const MAX_ANGLE = 120; // same limit as the joystick
const UPDATE_INTERVAL_MS = 100;
const INDICATOR_SIZE = 140;

type PermissionState = "prompt" | "granted" | "denied";

interface Orientation {
    beta: number;
    gamma: number;
}

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<"granted" | "denied">;
};

function permissionRequired(): boolean {
    return typeof DeviceOrientationEvent !== "undefined" &&
        typeof (DeviceOrientationEvent as DeviceOrientationEventWithPermission).requestPermission === "function";
}

function scaleAxis(delta: number): number {
    if (Math.abs(delta) < DEADZONE) {
        return 0;
    }

    return Math.sign(delta) * Math.min((Math.abs(delta) - DEADZONE) / (MAX_TILT - DEADZONE), 1);
}

function isLandscape(): boolean {
    return window.screen.orientation?.type?.startsWith("landscape") ?? window.innerWidth > window.innerHeight;
}

interface GyroInputProps {
    enabled: boolean;
}

export function GyroInput({ enabled }: GyroInputProps) {
    const { state, updateState, resetState } = useVirtualController();
    const theme = useTheme();

    const [permission, setPermission] = useState<PermissionState>(() => {
        return permissionRequired() ? "prompt" : "granted";
    });
    const [sensorAvailable, setSensorAvailable] = useState(false);
    const [holding, setHolding] = useState(false);
    const [landscape, setLandscape] = useState(isLandscape);

    const latestRef = useRef<Orientation | null>(null);
    const neutralRef = useRef<Orientation | null>(null);
    const lastUpdateRef = useRef(0);

    const stopHold = useCallback(() => {
        neutralRef.current = null;
        setHolding(false);
        resetState();
    }, [resetState]);

    useEffect(() => {
        if (permission !== "granted") {
            return;
        }

        const handleOrientation = (e: DeviceOrientationEvent) => {
            if (e.beta === null || e.gamma === null) {
                return;
            }

            const orientation = { beta: e.beta, gamma: e.gamma };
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

            // Tilting the top of the phone away from you lowers beta, which means "forward"
            updateState({
                velocity: scaleAxis(neutral.beta - orientation.beta),
                angle: scaleAxis(orientation.gamma - neutral.gamma) * MAX_ANGLE,
            });
        };

        window.addEventListener("deviceorientation", handleOrientation);
        return () => {
            window.removeEventListener("deviceorientation", handleOrientation);
        };
    }, [permission, updateState]);

    useEffect(() => {
        const handleResize = () => {
            setLandscape(isLandscape());
        };
        window.addEventListener("resize", handleResize);
        return () => {
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    useEffect(() => {
        if (!enabled || landscape) {
            stopHold();
        }
    }, [enabled, landscape, stopHold]);

    const requestPermission = useCallback(async () => {
        try {
            const result = await (DeviceOrientationEvent as DeviceOrientationEventWithPermission).requestPermission!();
            setPermission(result === "granted" ? "granted" : "denied");
        } catch {
            setPermission("denied");
        }
    }, []);

    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        if (!enabled || landscape || latestRef.current === null) {
            return;
        }

        e.currentTarget.setPointerCapture(e.pointerId);
        neutralRef.current = latestRef.current;
        lastUpdateRef.current = 0;
        setHolding(true);
    }, [enabled, landscape]);

    if (!window.isSecureContext) {
        return (
            <Typography color="error" sx={{ maxWidth: 260, textAlign: "center" }}>
                Gyro control requires Valetudo to be opened via HTTPS.
            </Typography>
        );
    }

    if (typeof DeviceOrientationEvent === "undefined") {
        return <Typography color="error">This browser does not provide motion sensor data.</Typography>;
    }

    if (permission === "prompt") {
        return (
            <Button variant="contained" onClick={requestPermission}>
                Allow motion sensor access
            </Button>
        );
    }

    if (permission === "denied") {
        return (
            <Typography color="error" sx={{ maxWidth: 260, textAlign: "center" }}>
                Motion sensor access was denied. Allow it in the browser settings and reload the page.
            </Typography>
        );
    }

    if (!sensorAvailable) {
        return <Typography color="text.secondary">Waiting for motion sensor data…</Typography>;
    }

    const dotX = (state.angle / MAX_ANGLE) * (INDICATOR_SIZE / 2 - 12);
    const dotY = -state.velocity * (INDICATOR_SIZE / 2 - 12);
    const ringColor = theme.palette.mode === "dark" ? theme.palette.grey[600] : theme.palette.grey[400];

    return (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <Box
                sx={{
                    position: "relative",
                    width: INDICATOR_SIZE,
                    height: INDICATOR_SIZE,
                    borderRadius: "50%",
                    border: `2px solid ${ringColor}`,
                }}
            >
                <Box
                    sx={{
                        position: "absolute",
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        left: "50%",
                        top: "50%",
                        transform: `translate(calc(-50% + ${dotX}px), calc(-50% + ${dotY}px))`,
                        backgroundColor: holding ? theme.palette.primary.main : ringColor,
                    }}
                />
            </Box>

            {landscape ? (
                <Typography color="text.secondary">Hold the phone in portrait orientation.</Typography>
            ) : (
                <Button
                    variant={holding ? "contained" : "outlined"}
                    disabled={!enabled}
                    onPointerDown={handlePointerDown}
                    onPointerUp={stopHold}
                    onPointerCancel={stopHold}
                    onContextMenu={(e) => {
                        e.preventDefault();
                    }}
                    sx={{ width: 200, height: 64, touchAction: "none" }}
                >
                    {holding ? "Tilt to drive" : "Hold to drive"}
                </Button>
            )}
        </Box>
    );
}
