import React from "react";
import { cx } from "./cx";
import styles from "./SegmentedControl.module.css";

export interface SegmentedControlOption<T extends string> {
    value: T;
    label: string;
}

export interface SegmentedControlProps<T extends string> {
    options: SegmentedControlOption<T>[];
    value: T;
    onChange: (value: T) => void;
    disabled?: boolean;
    "aria-label"?: string;
    className?: string;
}

export function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
    disabled = false,
    "aria-label": ariaLabel,
    className,
}: SegmentedControlProps<T>): React.ReactElement {
    return (
        <div role="group" aria-label={ariaLabel} className={cx(styles.track, disabled && styles.disabled, className)}>
            {options.map(option => {
                const active = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        className={cx(styles.segment, active && styles.active)}
                        aria-pressed={active}
                        disabled={disabled}
                        onClick={() => {
                            if (!active) {
                                onChange(option.value);
                            }
                        }}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}
