import React from "react";
import { MAX_ANGLE } from "./gyroMath";
import { Lens } from "./Lens";
import type { MovementVector } from "./useMovementSampler";

export interface DriveInputProps {
    enabled: boolean;
    vector: MovementVector;
    onMove: (vector: MovementVector) => void;
    onStop: () => void;
}

// Same semantics as the classic joystick: x and y relative to the radius, kept inside the circle
const pointerToVector = (element: HTMLElement, clientX: number, clientY: number): MovementVector => {
    const rect = element.getBoundingClientRect();
    const radius = rect.width / 2;
    let x = (clientX - rect.left - radius) / radius;
    let y = (rect.top + radius - clientY) / radius;

    const distance = Math.hypot(x, y);
    if (distance > 1) {
        x /= distance;
        y /= distance;
    }

    return {velocity: y, angle: x * MAX_ANGLE};
};

export const Joystick = ({enabled, vector, onMove, onStop}: DriveInputProps): React.ReactElement => {
    const pointerRef = React.useRef<number | null>(null);
    const [dragging, setDragging] = React.useState(false);

    const release = (): void => {
        if (pointerRef.current === null) {
            return;
        }

        pointerRef.current = null;
        setDragging(false);
        onStop();
    };

    return (
        <Lens
            aria-label="Joystick"
            aria-disabled={!enabled}
            vector={vector}
            active={dragging}
            disabled={!enabled}
            onPointerDown={event => {
                if (!enabled || pointerRef.current !== null) {
                    return;
                }

                event.currentTarget.setPointerCapture?.(event.pointerId);
                pointerRef.current = event.pointerId;
                setDragging(true);
                onMove(pointerToVector(event.currentTarget, event.clientX, event.clientY));
            }}
            onPointerMove={event => {
                if (!enabled || event.pointerId !== pointerRef.current) {
                    return;
                }

                onMove(pointerToVector(event.currentTarget, event.clientX, event.clientY));
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={event => event.preventDefault()}
        />
    );
};
