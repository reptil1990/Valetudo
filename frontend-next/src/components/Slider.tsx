import React from "react";
import { cx } from "./cx";
import styles from "./Slider.module.css";

export interface SliderProps {
    min: number;
    max: number;
    step?: number;
    value: number;
    onChange: (value: number) => void;
    onCommit: (value: number) => void;
    disabled?: boolean;
    label: string;
    className?: string;
}

// Same as the classic UI's committing sliders: how long a committed value is shown if the given value does not follow
const MAX_WAIT_MS = 5_000;

export const Slider = ({
    min,
    max,
    step = 1,
    value,
    onChange,
    onCommit,
    disabled = false,
    label,
    className,
}: SliderProps): React.ReactElement => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const [draft, setDraft] = React.useState<number | null>(null);
    const [awaiting, setAwaiting] = React.useState(false);
    const onCommitRef = React.useRef(onCommit);
    const labelId = React.useId();

    React.useEffect(() => {
        onCommitRef.current = onCommit;
    });

    // A new value from outside always wins over the local one
    React.useEffect(() => {
        setDraft(null);
        setAwaiting(false);
    }, [value]);

    React.useEffect(() => {
        if (!awaiting) {
            return;
        }

        const timeout = setTimeout(() => {
            setDraft(null);
            setAwaiting(false);
        }, MAX_WAIT_MS);

        return () => clearTimeout(timeout);
    }, [awaiting, draft]);

    // React's onChange fires while dragging; the native change event fires once the thumb is released
    React.useEffect(() => {
        const input = inputRef.current;
        if (!input) {
            return;
        }

        const onRelease = (): void => {
            const committed = Number(input.value);
            setDraft(committed);
            setAwaiting(true);
            onCommitRef.current(committed);
        };

        input.addEventListener("change", onRelease);

        return () => input.removeEventListener("change", onRelease);
    }, []);

    const shown = draft ?? value;
    const fill = max > min ? ((shown - min) / (max - min)) * 100 : 0;

    return (
        <div className={cx(styles.slider, disabled && styles.disabled, className)}>
            <span id={labelId} className={styles.label}>{label}</span>
            <input
                ref={inputRef}
                type="range"
                className={styles.input}
                aria-labelledby={labelId}
                min={min}
                max={max}
                step={step}
                value={shown}
                disabled={disabled}
                style={{"--fill": `${fill}%`} as React.CSSProperties}
                onChange={event => {
                    const next = Number(event.target.value);
                    setDraft(next);
                    setAwaiting(false);
                    onChange(next);
                }}
            />
        </div>
    );
};
