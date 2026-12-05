import React from "react";
import { cx } from "./cx";
import styles from "./Switch.module.css";

export interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    label: string;
    className?: string;
}

export const Switch = ({checked, onChange, disabled = false, label, className}: SwitchProps): React.ReactElement => {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            className={cx(styles.switch, className)}
            onClick={() => onChange(!checked)}
        >
            <span className={styles.label}>{label}</span>
            <span className={styles.track} aria-hidden="true">
                <span className={styles.thumb}/>
            </span>
        </button>
    );
};
