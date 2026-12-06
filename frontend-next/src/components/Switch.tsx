import React from "react";
import { cx } from "./cx";
import styles from "./Switch.module.css";

export interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    label: string;
    /** For use inside a SettingRow, which shows the label itself; the switch keeps it as its accessible name */
    hideLabel?: boolean;
    className?: string;
}

export const Switch = ({checked, onChange, disabled = false, label, hideLabel = false, className}: SwitchProps): React.ReactElement => {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            className={cx(styles.switch, hideLabel && styles.compact, className)}
            onClick={() => onChange(!checked)}
        >
            <span className={hideLabel ? styles.visuallyHidden : styles.label}>{label}</span>
            <span className={styles.track} aria-hidden="true">
                <span className={styles.thumb}/>
            </span>
        </button>
    );
};
