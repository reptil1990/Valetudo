import React from "react";
import { CapsuleButton } from "../../components";
import type { StructureKind } from "./editStructures";
import styles from "./EditActions.module.css";

export interface StructureEditingProps {
    docked: boolean;
    /** Structures of this mode on the map */
    count: number;
    dirty: boolean;
    onAdd: (kind: StructureKind) => void;
    onClear: () => void;
    onRefresh: () => void;
}

interface StructureActionsProps extends StructureEditingProps {
    noun: string;
    propertiesState: "pending" | "error" | "success";
    onRetryProperties: () => void;
    addButtons: Array<{ kind: StructureKind, label: string }>;
    saving: boolean;
    onSave: () => void;
    /** Shown above the buttons */
    status?: React.ReactNode;
}

// The part the classic VirtualRestrictionActions and MapAnnotationActions have in common
export const StructureActions = ({
    noun,
    docked,
    count,
    dirty,
    propertiesState,
    onRetryProperties,
    addButtons,
    saving,
    onAdd,
    onClear,
    onRefresh,
    onSave,
    status,
}: StructureActionsProps): React.ReactElement => {
    if (propertiesState === "error") {
        return (
            <div className={styles.actions}>
                <p className={styles.hint}>Could not load the supported {noun}</p>
                <div className={styles.buttons}>
                    <CapsuleButton onClick={onRetryProperties}>Retry</CapsuleButton>
                </div>
            </div>
        );
    }
    if (propertiesState === "pending") {
        return (
            <div className={styles.actions}>
                <p className={styles.hint}>Loading…</p>
            </div>
        );
    }
    if (!docked) {
        return (
            <div className={styles.actions}>
                <p className={styles.hint}>Editing {noun} requires the robot to be docked</p>
            </div>
        );
    }

    return (
        <div className={styles.actions}>
            {status}
            <div className={styles.buttons}>
                {addButtons.map(button => (
                    <CapsuleButton
                        key={button.kind}
                        disabled={saving}
                        onClick={() => {
                            onAdd(button.kind);
                        }}
                    >
                        {button.label}
                    </CapsuleButton>
                ))}
            </div>
            <div className={styles.buttons}>
                <CapsuleButton disabled={count === 0} onClick={onClear}>Clear</CapsuleButton>
                <CapsuleButton onClick={onRefresh}>Refresh</CapsuleButton>
                <CapsuleButton variant="primary" loading={saving} disabled={!dirty} onClick={onSave}>Save</CapsuleButton>
            </div>
        </div>
    );
};
