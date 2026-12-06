import React from "react";
import { CapsuleButton } from "./CapsuleButton";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import styles from "./ColorSheet.module.css";

export interface PresetColor {
    value: string;
    name: string;
}

export const PRESET_COLORS: PresetColor[] = [
    {value: "#4f8cff", name: "Blue"},
    {value: "#2fd0a5", name: "Teal"},
    {value: "#a78bfa", name: "Violet"},
    {value: "#ffb057", name: "Orange"},
    {value: "#ff7eb6", name: "Pink"},
    {value: "#ff5f5f", name: "Red"},
    {value: "#ffe066", name: "Yellow"},
    {value: "#3ddcf5", name: "Cyan"},
    {value: "#a3e35a", name: "Lime"},
    {value: "#8a9bb8", name: "Slate"},
];

const FALLBACK_CUSTOM = PRESET_COLORS[0].value;

// Spoken name of a colour: the preset's name, otherwise its hex value
export const describeColor = (color: string | undefined): string => {
    if (color === undefined) {
        return "Automatic";
    }

    const preset = PRESET_COLORS.find(entry => entry.value === color.toLowerCase());

    return preset !== undefined ? preset.name : `Custom colour ${color.toLowerCase()}`;
};

export interface ColorSheetProps {
    open: boolean;
    onClose: () => void;
    title: string;
    /** The chosen colour, undefined for automatic */
    value: string | undefined;
    onChange: (color: string | undefined) => void;
}

interface ColorChoicesProps {
    value: string | undefined;
    onPick: (color: string | undefined) => void;
}

// Mounted only while the sheet is open, so the free picker starts from the current colour every time
const ColorChoices = ({value, onPick}: ColorChoicesProps): React.ReactElement => {
    const [custom, setCustom] = React.useState(value ?? FALLBACK_CUSTOM);
    const pickerId = React.useId();
    const automaticId = React.useId();
    const automaticHintId = React.useId();
    const current = value?.toLowerCase();

    return (
        <div className={styles.body}>
            <div className={styles.presets} role="group" aria-label="Presets">
                {PRESET_COLORS.map(preset => {
                    const selected = preset.value === current;

                    return (
                        <button
                            key={preset.value}
                            type="button"
                            className={cx(styles.preset, selected && styles.selected)}
                            aria-label={preset.name}
                            aria-pressed={selected}
                            onClick={() => onPick(preset.value)}
                        >
                            <span className={styles.dot} style={{backgroundColor: preset.value}} aria-hidden="true">
                                {selected && <Icon name="check" size={18}/>}
                            </span>
                        </button>
                    );
                })}
            </div>
            <button
                type="button"
                className={cx(styles.automatic, value === undefined && styles.automaticSelected)}
                aria-pressed={value === undefined}
                aria-labelledby={automaticId}
                aria-describedby={automaticHintId}
                onClick={() => onPick(undefined)}
            >
                <span className={cx(styles.dot, styles.autoDot)} aria-hidden="true">A</span>
                <span className={styles.automaticText}>
                    <span id={automaticId} className={styles.automaticLabel}>Automatic</span>
                    <span id={automaticHintId} className={styles.automaticHint}>The map picks a colour</span>
                </span>
                <span className={styles.check} aria-hidden="true">
                    {value === undefined && <Icon name="check" size={20}/>}
                </span>
            </button>
            <div className={styles.custom}>
                <input
                    id={pickerId}
                    type="color"
                    className={styles.picker}
                    value={custom}
                    onChange={event => setCustom(event.target.value)}
                />
                <label htmlFor={pickerId} className={styles.customLabel}>Custom colour</label>
                <CapsuleButton variant="primary" onClick={() => onPick(custom.toLowerCase())}>Apply</CapsuleButton>
            </div>
        </div>
    );
};

export const ColorSheet = ({open, onClose, title, value, onChange}: ColorSheetProps): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onClose} title={title}>
            <ColorChoices
                value={value}
                onPick={color => {
                    onChange(color);
                    onClose();
                }}
            />
        </Sheet>
    );
};
