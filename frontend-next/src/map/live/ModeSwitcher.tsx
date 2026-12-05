import React from "react";
import { SegmentedControl } from "../../components";
import styles from "./ModeSwitcher.module.css";

// Same values as the classic live map, which shares the stored mode
export type LiveMapMode = "segments" | "zones" | "goto";

const LABELS: Record<LiveMapMode, string> = {
    segments: "Rooms",
    zones: "Zones",
    goto: "Go to",
};

export interface ModeSwitcherProps {
    modes: LiveMapMode[];
    mode: LiveMapMode;
    onChange: (mode: LiveMapMode) => void;
}

const ModeSwitcher = ({modes, mode, onChange}: ModeSwitcherProps): React.ReactElement | null => {
    if (modes.length === 0) {
        return null;
    }

    return (
        <div className={styles.capsule}>
            <SegmentedControl
                aria-label="Map mode"
                options={modes.map(m => {
                    return {value: m, label: LABELS[m]};
                })}
                value={mode}
                onChange={onChange}
                className={styles.control}
            />
        </div>
    );
};

export default ModeSwitcher;
