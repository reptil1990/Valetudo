import React from "react";
import { cx } from "./cx";
import styles from "./SettingRow.module.css";

export interface SettingRowProps {
    label: string;
    description?: React.ReactNode;
    control: React.ReactNode;
    disabled?: boolean;
}

export const SettingRow = ({label, description, control, disabled = false}: SettingRowProps): React.ReactElement => {
    const labelId = React.useId();
    const descriptionId = React.useId();

    return (
        <div
            role="group"
            aria-labelledby={labelId}
            aria-describedby={description !== undefined ? descriptionId : undefined}
            aria-disabled={disabled || undefined}
            className={cx(styles.row, disabled && styles.disabled)}
        >
            <div className={styles.text}>
                <span id={labelId} className={styles.label}>{label}</span>
                {description !== undefined && <span id={descriptionId} className={styles.description}>{description}</span>}
            </div>
            <div className={styles.control}>{control}</div>
        </div>
    );
};
