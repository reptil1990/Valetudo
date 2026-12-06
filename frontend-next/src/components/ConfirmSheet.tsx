import React from "react";
import { CapsuleButton } from "./CapsuleButton";
import { cx } from "./cx";
import { Sheet } from "./Sheet";
import styles from "./ConfirmSheet.module.css";

export interface ConfirmSheetProps {
    open: boolean;
    title: string;
    body: React.ReactNode;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export const ConfirmSheet = ({
    open,
    title,
    body,
    confirmLabel,
    destructive = false,
    onConfirm,
    onCancel,
}: ConfirmSheetProps): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onCancel} title={title}>
            <div className={styles.body}>{body}</div>
            <div className={styles.actions}>
                <CapsuleButton onClick={onCancel}>Cancel</CapsuleButton>
                <CapsuleButton
                    variant={destructive ? "glass" : "primary"}
                    className={cx(destructive && styles.destructive)}
                    onClick={onConfirm}
                >
                    {confirmLabel}
                </CapsuleButton>
            </div>
        </Sheet>
    );
};
