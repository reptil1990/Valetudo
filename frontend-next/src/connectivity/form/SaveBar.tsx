import React from "react";
import { CapsuleButton } from "../../components";
import styles from "./form.module.css";

export interface SaveBarProps {
    dirty: boolean;
    valid: boolean;
    saving: boolean;
    onSave: () => void;
    onReset: () => void;
}

export const SaveBar = ({dirty, valid, saving, onSave, onReset}: SaveBarProps): React.ReactElement => {
    let status = "No unsaved changes";
    if (dirty) {
        status = valid ? "Unsaved changes" : "Check the highlighted fields";
    }

    return (
        <div className={styles.saveBar}>
            <p className={styles.saveStatus} aria-live="polite">{status}</p>
            <div className={styles.saveButtons}>
                <CapsuleButton disabled={!dirty || saving} onClick={onReset}>Reset</CapsuleButton>
                <CapsuleButton variant="primary" loading={saving} disabled={!dirty || !valid} onClick={onSave}>
                    Save configuration
                </CapsuleButton>
            </div>
        </div>
    );
};
