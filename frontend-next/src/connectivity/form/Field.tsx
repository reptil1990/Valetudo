import React from "react";
import { CapsuleButton } from "../../components";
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
    /** Keeps a multi-line value out of the page until the user shows or edits it */
    secret?: boolean;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    onFocus?: () => void;
    onBlur?: () => void;
}

type SecretMode = "masked" | "shown" | "editing";

const secretSummary = (value: string): string => {
    if (value === "") {
        return "Not set";
    }
    // What the robot sends instead of a stored secret
    if (value === "<redacted>") {
        return "•••••• (stored on the robot)";
    }

    return `•••••• (${value.length} characters)`;
};

const areaAttributes = {
    rows: 3,
    autoComplete: "off",
    autoCapitalize: "off",
    autoCorrect: "off",
    spellCheck: false,
};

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
    const [secretMode, setSecretMode] = React.useState<SecretMode>("masked");
    const areaRef = React.useRef<HTMLTextAreaElement>(null);
    const invalid = error !== undefined && error !== "";
    const describedBy = [help !== undefined ? helpId : undefined, invalid ? errorId : undefined].filter(Boolean).join(" ");

    React.useEffect(() => {
        if (secretMode === "editing") {
            areaRef.current?.focus();
        }
    }, [secretMode]);

    const shared = {
        id: inputId,
        "aria-required": required || undefined,
        "aria-invalid": invalid || undefined,
        "aria-describedby": describedBy !== "" ? describedBy : undefined,
    };
    const editable = {
        ...shared,
        value: value,
        placeholder: placeholder,
        disabled: disabled,
        readOnly: readOnly,
        onFocus: onFocus,
        onBlur: onBlur,
    };
    const lowerLabel = label.toLowerCase();

    let control: React.ReactNode;
    if (multiline && secret) {
        // CSS masking (-webkit-text-security) is not supported everywhere, so the value only enters the page on request
        control = (
            <div className={styles.secret}>
                {secretMode === "masked" ? (
                    <output {...shared} className={cx(styles.input, styles.secretSummary, invalid && styles.invalid)}>
                        {secretSummary(value)}
                    </output>
                ) : (
                    <textarea
                        {...editable}
                        {...areaAttributes}
                        ref={areaRef}
                        readOnly={readOnly || secretMode === "shown"}
                        className={cx(styles.input, styles.area, invalid && styles.invalid)}
                        onChange={event => onChange(event.target.value)}
                    />
                )}
                <div className={styles.secretActions}>
                    {secretMode === "masked" ? (
                        <CapsuleButton aria-label={`Show ${lowerLabel}`} disabled={disabled} onClick={() => setSecretMode("shown")}>
                            Show
                        </CapsuleButton>
                    ) : (
                        <CapsuleButton aria-label={`Hide ${lowerLabel}`} onClick={() => setSecretMode("masked")}>
                            Hide
                        </CapsuleButton>
                    )}
                    {secretMode !== "editing" && !readOnly && (
                        <CapsuleButton aria-label={`Edit ${lowerLabel}`} disabled={disabled} onClick={() => setSecretMode("editing")}>
                            Edit
                        </CapsuleButton>
                    )}
                </div>
            </div>
        );
    } else if (multiline) {
        control = (
            <textarea
                {...editable}
                {...areaAttributes}
                className={cx(styles.input, styles.area, invalid && styles.invalid)}
                onChange={event => onChange(event.target.value)}
            />
        );
    } else {
        control = (
            <input
                {...editable}
                type={type}
                inputMode={type === "number" ? "numeric" : undefined}
                min={min}
                max={max}
                className={cx(styles.input, invalid && styles.invalid)}
                onChange={event => onChange(event.target.value)}
            />
        );
    }

    return (
        <div className={cx(styles.field, disabled && styles.disabled)}>
            <label htmlFor={inputId} className={styles.label}>{label}</label>
            {control}
            {help !== undefined && <span id={helpId} className={styles.help}>{help}</span>}
            {invalid && <span id={errorId} className={styles.error}>{error}</span>}
        </div>
    );
};
