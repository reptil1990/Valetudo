import React from "react";
import { CapsuleButton, Sheet } from "../../components";
import styles from "./EditActions.module.css";

export interface UnsavedChangesSheetProps {
    open: boolean;
    onDiscard: () => void;
    onStay: () => void;
}

export const UnsavedChangesSheet = ({open, onDiscard, onStay}: UnsavedChangesSheetProps): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onStay} title="Unsaved changes">
            <p className={styles.sheetText}>Your changes have not been saved. Discard them?</p>
            <div className={styles.sheetButtons}>
                <CapsuleButton onClick={onDiscard}>Discard</CapsuleButton>
                <CapsuleButton variant="primary" onClick={onStay}>Stay</CapsuleButton>
            </div>
        </Sheet>
    );
};
