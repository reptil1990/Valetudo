import React from "react";
import { cx } from "./cx";
import styles from "./Chip.module.css";

export interface ChipProps {
    selected?: boolean;
    onClick?: () => void;
    disabled?: boolean;
    className?: string;
    children: React.ReactNode;
}

export const Chip = ({selected = false, onClick, disabled = false, className, children}: ChipProps): React.ReactElement => {
    const classes = cx(styles.chip, selected && styles.selected, className);

    if (onClick) {
        return (
            <button
                type="button"
                className={cx(classes, styles.interactive)}
                aria-pressed={selected}
                disabled={disabled}
                onClick={onClick}
            >
                {children}
            </button>
        );
    }

    return <span className={cx(classes, disabled && styles.disabled)}>{children}</span>;
};
