import { useConsumableResetMutation } from "@api/hooks";
import type { ConsumableMeta, ConsumableState } from "@api/types";
import { getConsumableName } from "@classic/utils";
import React from "react";
import { CapsuleButton, ConfirmSheet } from "../../components";
import { cx } from "../../components/cx";
import styles from "./Consumables.module.css";
import { describeRemaining } from "./remaining";

export interface ConsumableTileProps {
    consumable: ConsumableMeta;
    state?: ConsumableState;
}

export const ConsumableTile = ({consumable, state}: ConsumableTileProps): React.ReactElement => {
    const titleId = React.useId();
    const [confirming, setConfirming] = React.useState(false);
    const {mutate: resetConsumable, isPending} = useConsumableResetMutation();
    const name = getConsumableName(consumable.type, consumable.subType);
    const remaining = state !== undefined ? describeRemaining(consumable, state) : undefined;

    return (
        <section className={styles.tile} aria-labelledby={titleId}>
            <h2 id={titleId} className={styles.name}>{name}</h2>
            {remaining?.percent !== undefined && (
                <div
                    className={styles.track}
                    role="progressbar"
                    aria-labelledby={titleId}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={remaining.percent}
                >
                    <div className={styles.fill} style={{width: `${remaining.percent}%`}}/>
                </div>
            )}
            {remaining !== undefined && (
                <p className={cx(styles.remaining, remaining.depleted && styles.depleted)}>{remaining.label}</p>
            )}
            <CapsuleButton
                className={styles.reset}
                icon="retry"
                loading={isPending}
                onClick={() => {
                    setConfirming(true);
                }}
            >
                Reset
            </CapsuleButton>
            <ConfirmSheet
                open={confirming}
                title="Reset consumable?"
                body={`Do you really want to reset the ${name} consumable?`}
                confirmLabel="Reset"
                destructive
                onConfirm={() => {
                    setConfirming(false);
                    resetConsumable(consumable);
                }}
                onCancel={() => {
                    setConfirming(false);
                }}
            />
        </section>
    );
};
