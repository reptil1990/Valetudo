import React from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import styles from "./PasswordField.module.css";

export interface PasswordFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    disabled?: boolean;
}

export const PasswordField = ({label, value, onChange, error, disabled = false}: PasswordFieldProps): React.ReactElement => {
    const [visible, setVisible] = React.useState(false);
    const inputId = React.useId();
    const errorId = React.useId();
    const invalid = error !== undefined && error !== "";

    return (
        <div className={cx(styles.field, disabled && styles.disabled)}>
            <label htmlFor={inputId} className={styles.label}>{label}</label>
            <div className={styles.control}>
                <input
                    id={inputId}
                    type={visible ? "text" : "password"}
                    className={cx(styles.input, invalid && styles.invalid)}
                    value={value}
                    disabled={disabled}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? errorId : undefined}
                    onChange={event => onChange(event.target.value)}
                />
                <button
                    type="button"
                    className={styles.toggle}
                    aria-label="Show password"
                    aria-pressed={visible}
                    disabled={disabled}
                    onClick={() => setVisible(previous => !previous)}
                >
                    <Icon name={visible ? "eyeOff" : "eye"} size={20}/>
                </button>
            </div>
            {invalid && <span id={errorId} className={styles.error}>{error}</span>}
        </div>
    );
};
