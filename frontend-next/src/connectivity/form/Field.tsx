import React from "react";
import { Icon } from "../../components";
import { cx } from "../../components/cx";
import styles from "./form.module.css";

export interface FieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    help?: string;
    error?: string;
    placeholder?: string;
    type?: "text" | "number";
    min?: number;
    max?: number;
    /** A multi-line text area, for certificates and keys */
    multiline?: boolean;
    /** Masks a multi-line value until the user shows it */
    secret?: boolean;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    onFocus?: () => void;
    onBlur?: () => void;
}

// A text field with the old pages' helper text below it; the design system's TextField has no help text or text area
export const Field = ({
    label,
    value,
    onChange,
    help,
    error,
    placeholder,
    type = "text",
    min,
    max,
    multiline = false,
    secret = false,
    required = false,
    disabled = false,
    readOnly = false,
    onFocus,
    onBlur,
}: FieldProps): React.ReactElement => {
    const inputId = React.useId();
    const helpId = React.useId();
    const errorId = React.useId();
    const [revealed, setRevealed] = React.useState(false);
    const invalid = error !== undefined && error !== "";
    const describedBy = [help !== undefined ? helpId : undefined, invalid ? errorId : undefined].filter(Boolean).join(" ");

    const shared = {
        id: inputId,
        value: value,
        placeholder: placeholder,
        disabled: disabled,
        readOnly: readOnly,
        "aria-required": required || undefined,
        "aria-invalid": invalid || undefined,
        "aria-describedby": describedBy !== "" ? describedBy : undefined,
        onFocus: onFocus,
        onBlur: onBlur,
    };

    return (
        <div className={cx(styles.field, disabled && styles.disabled)}>
            <label htmlFor={inputId} className={styles.label}>{label}</label>
            {multiline ? (
                <div className={styles.areaControl}>
                    <textarea
                        {...shared}
                        rows={3}
                        autoComplete="off"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        className={cx(styles.input, styles.area, secret && !revealed && styles.masked, invalid && styles.invalid)}
                        onChange={event => onChange(event.target.value)}
                    />
                    {secret && (
                        <button
                            type="button"
                            className={styles.toggle}
                            aria-label={`Show ${label.toLowerCase()}`}
                            aria-pressed={revealed}
                            disabled={disabled}
                            onClick={() => setRevealed(previous => !previous)}
                        >
                            <Icon name={revealed ? "eyeOff" : "eye"} size={20}/>
                        </button>
                    )}
                </div>
            ) : (
                <input
                    {...shared}
                    type={type}
                    inputMode={type === "number" ? "numeric" : undefined}
                    min={min}
                    max={max}
                    className={cx(styles.input, invalid && styles.invalid)}
                    onChange={event => onChange(event.target.value)}
                />
            )}
            {help !== undefined && <span id={helpId} className={styles.help}>{help}</span>}
            {invalid && <span id={errorId} className={styles.error}>{error}</span>}
        </div>
    );
};
