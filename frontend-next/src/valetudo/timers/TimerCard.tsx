import { useTimerActionMutation, useTimerDeletionMutation, useTimerModificationMutation } from "@api/hooks";
import type { Timer, TimerProperties } from "@api/types";
import React from "react";
import { CapsuleButton, ConfirmSheet, Switch } from "../../components";
import { cx } from "../../components/cx";
import { timerActionLabels, weekdays } from "./labels";
import { TimerEditor } from "./TimerEditor";
import { formatTime, toLocalTimer, toUtcTimer } from "./timerTime";
import styles from "./Timers.module.css";

export interface TimerCardProps {
    timer: Timer;
    timerProperties: TimerProperties;
}

export const TimerCard = ({timer, timerProperties}: TimerCardProps): React.ReactElement => {
    const titleId = React.useId();
    const [editing, setEditing] = React.useState(false);
    const [confirming, setConfirming] = React.useState<"delete" | "execute" | undefined>(undefined);
    const {mutate: modifyTimer, isPending: modifying, variables: modifyVariables} = useTimerModificationMutation();
    const {mutate: deleteTimer} = useTimerDeletionMutation();
    const {mutate: execTimerAction} = useTimerActionMutation();

    const timerInLocalTime = React.useMemo(() => toLocalTimer(timer), [timer]);
    const label = timer.label || "Timer";
    const dialogTimerText = timer.label ? `"${timer.label}"` : "this timer";
    const activeDays = weekdays.filter(day => timerInLocalTime.dow.includes(day.dow));
    const preActionCount = timer.pre_actions?.length ?? 0;
    const enabled = modifying && modifyVariables !== undefined ? modifyVariables.enabled : timer.enabled;

    const save = (localTimer: Timer): void => {
        modifyTimer(toUtcTimer(localTimer));
    };

    return (
        <section className={styles.tile} aria-labelledby={titleId}>
            <div className={styles.tileHeader}>
                <h2 id={titleId} className={styles.name} title={timer.id}>{label}</h2>
                <Switch
                    label="Enabled"
                    hideLabel
                    checked={enabled}
                    disabled={modifying}
                    onChange={checked => {
                        save({...timerInLocalTime, enabled: checked});
                    }}
                />
            </div>

            <p className={styles.time}>
                <span className={styles.localTime}>{formatTime(timerInLocalTime.hour, timerInLocalTime.minute)}</span>
                <span className={styles.utcTime}>{`${formatTime(timer.hour, timer.minute)} UTC`}</span>
            </p>

            <ul className={styles.days} aria-hidden="true">
                {weekdays.map(day => {
                    const active = timerInLocalTime.dow.includes(day.dow);

                    return (
                        <li key={day.dow} className={cx(styles.day, active && styles.dayActive)}>
                            {day.label.toUpperCase().slice(0, 3)}
                        </li>
                    );
                })}
            </ul>
            <span className={styles.visuallyHidden}>{`Runs on ${activeDays.map(day => day.label).join(", ")}`}</span>

            <p className={styles.action}>
                <span>{timerActionLabels[timer.action.type]}</span>
                {preActionCount > 0 && (
                    <span className={styles.preActions}>{`${preActionCount} Pre-Action${preActionCount > 1 ? "s" : ""}`}</span>
                )}
            </p>

            <div className={styles.tileActions}>
                <CapsuleButton
                    onClick={() => {
                        setEditing(true);
                    }}
                >
                    Edit
                </CapsuleButton>
                <CapsuleButton
                    icon="play"
                    onClick={() => {
                        setConfirming("execute");
                    }}
                >
                    Run now
                </CapsuleButton>
                <CapsuleButton
                    className={styles.delete}
                    onClick={() => {
                        setConfirming("delete");
                    }}
                >
                    Delete
                </CapsuleButton>
            </div>

            {editing && (
                <TimerEditor
                    timerInLocalTime={timerInLocalTime}
                    timerProperties={timerProperties}
                    onCancel={() => {
                        setEditing(false);
                    }}
                    onSave={localTimer => {
                        setEditing(false);
                        save(localTimer);
                    }}
                />
            )}

            <ConfirmSheet
                open={confirming === "delete"}
                title="Delete timer?"
                body={`Do you really want to delete ${dialogTimerText}?`}
                confirmLabel="Delete"
                destructive
                onConfirm={() => {
                    setConfirming(undefined);
                    deleteTimer(timer.id);
                }}
                onCancel={() => {
                    setConfirming(undefined);
                }}
            />
            <ConfirmSheet
                open={confirming === "execute"}
                title="Execute timer?"
                body={`Do you really want to execute ${dialogTimerText} right now?`}
                confirmLabel="Execute"
                onConfirm={() => {
                    setConfirming(undefined);
                    execTimerAction({timerId: timer.id, timerAction: "execute_now"});
                }}
                onCancel={() => {
                    setConfirming(undefined);
                }}
            />
        </section>
    );
};
