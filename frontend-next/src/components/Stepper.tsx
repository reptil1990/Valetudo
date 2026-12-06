import React from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import styles from "./Stepper.module.css";

export interface StepperProps {
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
    format?: (value: number) => string;
    className?: string;
}

export const Stepper = ({value, min, max, onChange, format = String, className}: StepperProps): React.ReactElement => {
    return (
        <div className={cx(styles.stepper, className)}>
            <button
                type="button"
                className={styles.button}
                aria-label="Decrease"
                disabled={value <= min}
                onClick={() => onChange(Math.max(min, value - 1))}
            >
                <Icon name="minus" size={18}/>
            </button>
            <output className={styles.value} aria-live="polite">{format(value)}</output>
            <button
                type="button"
                className={styles.button}
                aria-label="Increase"
                disabled={value >= max}
                onClick={() => onChange(Math.min(max, value + 1))}
            >
                <Icon name="plus" size={18}/>
            </button>
        </div>
    );
};
