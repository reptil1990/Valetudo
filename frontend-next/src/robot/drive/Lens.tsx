import React from "react";
import { cx } from "../../components/cx";
import { MAX_ANGLE } from "./gyroMath";
import styles from "./Lens.module.css";
import type { MovementVector } from "./useMovementSampler";

export interface LensProps extends React.HTMLAttributes<HTMLDivElement> {
    vector: MovementVector;
    active: boolean;
    disabled: boolean;
}

// Glass disc with a ball that shows the vector being sent; shared by the joystick and the gyro
export const Lens = ({vector, active, disabled, className, ...rest}: LensProps): React.ReactElement => {
    const position = {
        "--x": vector.angle / MAX_ANGLE,
        "--y": -vector.velocity,
    } as React.CSSProperties;

    return (
        <div
            {...rest}
            className={cx(styles.lens, active && styles.active, disabled && styles.disabled, className)}
            style={position}
        >
            <span className={styles.cross} aria-hidden="true"/>
            <span className={styles.ball} aria-hidden="true"/>
        </div>
    );
};
