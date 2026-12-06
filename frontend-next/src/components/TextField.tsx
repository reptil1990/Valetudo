import React from "react";
import { cx } from "./cx";
import styles from "./TextField.module.css";

export interface TextFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    type?: React.HTMLInputTypeAttribute;
    placeholder?: string;
    error?: string;
    disabled?: boolean;
    className?: string;
}

export const TextField = ({
    label,
    value,
    onChange,
    type = "text",
    placeholder,
    error,
    disabled = false,
    className,
}: TextFieldProps): React.ReactElement => {
    const inputId = React.useId();
    const errorId = React.useId();
    const invalid = error !== undefined && error !== "";

    return (
        <div className={cx(styles.field, disabled && styles.disabled, className)}>
            <label htmlFor={inputId} className={styles.label}>{label}</label>
            <input
                id={inputId}
                type={type}
                className={cx(styles.input, invalid && styles.invalid)}
                value={value}
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? errorId : undefined}
                onChange={event => onChange(event.target.value)}
            />
            {invalid && <span id={errorId} className={styles.error}>{error}</span>}
        </div>
    );
};
