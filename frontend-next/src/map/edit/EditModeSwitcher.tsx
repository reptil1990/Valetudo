import React from "react";
import { SegmentedControl } from "../../components";
import type { EditMode } from "./editStructures";
import styles from "./EditModeSwitcher.module.css";

export const EDIT_MODE_LABELS: Record<EditMode, string> = {
    rooms: "Rooms",
    restrictions: "Restrictions",
    annotations: "Annotations",
    glass: "Mirrors & windows",
};

export interface EditModeSwitcherProps {
    modes: EditMode[];
    value: EditMode;
    onChange: (mode: EditMode) => void;
    className?: string;
}

export const EditModeSwitcher = ({modes, value, onChange, className}: EditModeSwitcherProps): React.ReactElement => {
    return (
        <div className={className}>
            <SegmentedControl
                aria-label="Edit mode"
                className={styles.switcher}
                options={modes.map(mode => ({value: mode, label: EDIT_MODE_LABELS[mode]}))}
                value={value}
                onChange={onChange}
            />
        </div>
    );
};
