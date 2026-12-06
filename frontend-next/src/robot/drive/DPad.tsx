import React from "react";
import { cx } from "../../components/cx";
import styles from "./DPad.module.css";
import type { DriveInputProps } from "./Joystick";
import type { MovementVector } from "./useMovementSampler";

interface Direction {
    label: string;
    area: string;
    vector: MovementVector;
    icon: React.ReactNode;
}

const DIRECTIONS: Direction[] = [
    {label: "Forward", area: "forward", vector: {velocity: 1, angle: 0}, icon: <path d="M12 19V5M6 11l6-6 6 6"/>},
    {label: "Rotate left", area: "left", vector: {velocity: 0, angle: -120}, icon: <path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6"/>},
    {label: "Rotate right", area: "right", vector: {velocity: 0, angle: 120}, icon: <path d="M20 10a8 8 0 1 0-1.5 7M20 4v6h-6"/>},
    {label: "Backward", area: "backward", vector: {velocity: -1, angle: 0}, icon: <path d="M12 5v14M6 13l6 6 6-6"/>},
];

const DPadButton = ({direction, enabled, onMove, onStop}: Omit<DriveInputProps, "vector"> & { direction: Direction }): React.ReactElement => {
    const [held, setHeld] = React.useState(false);
    const heldRef = React.useRef(false);

    const release = (): void => {
        if (!heldRef.current) {
            return;
        }

        heldRef.current = false;
        setHeld(false);
        onStop();
    };

    React.useEffect(() => {
        if (!enabled) {
            heldRef.current = false;
            setHeld(false);
        }
    }, [enabled]);

    return (
        <button
            type="button"
            aria-label={direction.label}
            disabled={!enabled}
            className={cx(styles.button, styles[direction.area], held && styles.held)}
            onPointerDown={event => {
                if (!enabled) {
                    return;
                }

                event.currentTarget.setPointerCapture?.(event.pointerId);
                heldRef.current = true;
                setHeld(true);
                onMove(direction.vector);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={event => event.preventDefault()}
        >
            <svg
                width={28}
                height={28}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
            >
                {direction.icon}
            </svg>
        </button>
    );
};

export const DPad = ({enabled, onMove, onStop}: Omit<DriveInputProps, "vector">): React.ReactElement => {
    return (
        <div className={styles.pad}>
            {DIRECTIONS.map(direction => (
                <DPadButton key={direction.area} direction={direction} enabled={enabled} onMove={onMove} onStop={onStop}/>
            ))}
        </div>
    );
};
