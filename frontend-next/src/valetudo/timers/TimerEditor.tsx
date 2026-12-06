import { Timer, TimerProperties, ValetudoTimerActionType, ValetudoTimerPreActionType } from "@api/types";
import React from "react";
import { CapsuleButton, Sheet, Switch, TextField } from "../../components";
import { cx } from "../../components/cx";
import { timerActionLabels, weekdays } from "./labels";
import { PreActionControl, preActionConfig } from "./PreActionControl";
import { ActionControlProps, SegmentCleanupControls } from "./SegmentCleanupControls";
import { Select } from "./Select";
import { formatTime, toUtcTimer } from "./timerTime";
import styles from "./Timers.module.css";

// Ported from the classic ActionControls, including its operator precedence: iterations only fail when set to 0
const validateParams: Record<ValetudoTimerActionType, (params: Record<string, unknown>) => boolean> = {
    [ValetudoTimerActionType.FULL_CLEANUP]: () => true,
    [ValetudoTimerActionType.SEGMENT_CLEANUP]: params => {
        return ((params.segment_ids as string[] | undefined)?.length ?? 0) > 0 && Boolean(params.iterations ?? true);
    },
};

const actionControls: Record<ValetudoTimerActionType, React.ComponentType<ActionControlProps> | null> = {
    [ValetudoTimerActionType.FULL_CLEANUP]: null,
    [ValetudoTimerActionType.SEGMENT_CLEANUP]: SegmentCleanupControls,
};

const isKnownAction = (type: string): type is ValetudoTimerActionType => {
    return Object.prototype.hasOwnProperty.call(validateParams, type);
};

export interface TimerEditorProps {
    timerInLocalTime: Timer;
    timerProperties: TimerProperties;
    onSave: (timerInLocalTime: Timer) => void;
    onCancel: () => void;
}

export const TimerEditor = ({timerInLocalTime, timerProperties, onSave, onCancel}: TimerEditorProps): React.ReactElement => {
    const [editTimer, setEditTimer] = React.useState<Timer>(timerInLocalTime);
    const actionType = editTimer.action.type;
    const knownAction = isKnownAction(actionType);
    const validAction = knownAction && validateParams[actionType](editTimer.action.params);
    const hasWeekday = editTimer.dow.length > 0;
    const utc = toUtcTimer(editTimer);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const ActionControl = knownAction ? actionControls[actionType] : null;
    const actionSupported = (timerProperties.supportedActions as string[]).includes(actionType);

    const setPreAction = (type: ValetudoTimerPreActionType, enabled: boolean, hasParams: boolean, params: Record<string, unknown>): void => {
        setEditTimer(current => {
            const preActions = (Array.isArray(current.pre_actions) ? current.pre_actions : []).filter(preAction => {
                return preAction.type !== type;
            });
            if (enabled && hasParams) {
                preActions.push({type: type, params: params});
            }

            return {...current, pre_actions: preActions};
        });
    };

    return (
        <Sheet open={true} onClose={onCancel} title={editTimer.id === "" ? "Add timer" : "Edit timer"} className={styles.editor}>
            <div className={styles.form}>
                <section className={styles.section}>
                    <h3 className={styles.sectionTitle}>General</h3>
                    <Switch
                        label="Enabled"
                        checked={editTimer.enabled}
                        onChange={checked => {
                            setEditTimer({...editTimer, enabled: checked});
                        }}
                    />
                    <TextField
                        label="Custom Label"
                        value={editTimer.label ?? ""}
                        onChange={value => {
                            const label = value.substring(0, 24);
                            setEditTimer({...editTimer, label: label.length === 0 ? undefined : label});
                        }}
                    />
                </section>

                <section className={styles.section}>
                    <h3 className={styles.sectionTitle}>Schedule</h3>
                    <div role="group" aria-label="Weekdays" className={styles.weekdays}>
                        {weekdays.map(day => {
                            const active = editTimer.dow.includes(day.dow);

                            return (
                                <button
                                    key={day.dow}
                                    type="button"
                                    className={cx(styles.weekday, active && styles.weekdayActive)}
                                    aria-label={day.label}
                                    aria-pressed={active}
                                    onClick={() => {
                                        setEditTimer({
                                            ...editTimer,
                                            dow: active ? editTimer.dow.filter(dow => dow !== day.dow) : [...editTimer.dow, day.dow],
                                        });
                                    }}
                                >
                                    {day.label.slice(0, 3)}
                                </button>
                            );
                        })}
                    </div>
                    {!hasWeekday && <p className={styles.hint}>Select at least one weekday.</p>}
                    <TextField
                        label={`Select time (${timezone})`}
                        type="time"
                        value={formatTime(editTimer.hour, editTimer.minute)}
                        onChange={value => {
                            if (value) {
                                const [hours, minutes] = value.split(":").map(Number);
                                setEditTimer({...editTimer, hour: hours, minute: minutes});
                            }
                        }}
                    />
                    <p className={styles.hint}>{`UTC: ${formatTime(utc.hour, utc.minute)}`}</p>
                </section>

                {timerProperties.supportedPreActions.length > 0 && (
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Pre-Actions</h3>
                        {timerProperties.supportedPreActions.filter(type => preActionConfig[type] !== undefined).map(type => {
                            const existing = timerInLocalTime.pre_actions?.find(preAction => preAction.type === type);

                            return (
                                <PreActionControl
                                    key={type}
                                    type={type}
                                    wasEnabled={existing !== undefined}
                                    params={existing?.params ?? {}}
                                    setParams={(enabled, hasParams, params) => {
                                        setPreAction(type, enabled, hasParams, params);
                                    }}
                                />
                            );
                        })}
                    </section>
                )}

                <section className={styles.section}>
                    <h3 className={styles.sectionTitle}>Action</h3>
                    <Select
                        label="Action"
                        value={actionSupported ? actionType : ""}
                        placeholder={actionSupported ? undefined : "Select…"}
                        options={timerProperties.supportedActions.map(action => ({value: action, label: timerActionLabels[action]}))}
                        onChange={value => {
                            setEditTimer({...editTimer, action: {type: value as ValetudoTimerActionType, params: {}}});
                        }}
                    />
                    {!knownAction && (
                        <p className={styles.errorText}>
                            The currently configured action does not exist. Please select a different action.
                        </p>
                    )}
                    {ActionControl !== null && (
                        <ActionControl
                            params={editTimer.action.params}
                            setParams={params => {
                                setEditTimer({...editTimer, action: {...editTimer.action, params: params}});
                            }}
                        />
                    )}
                </section>

                <div className={styles.formActions}>
                    <CapsuleButton onClick={onCancel}>Cancel</CapsuleButton>
                    <CapsuleButton
                        variant="primary"
                        disabled={!validAction || !hasWeekday}
                        onClick={() => {
                            onSave(editTimer);
                        }}
                    >
                        Save
                    </CapsuleButton>
                </div>
            </div>
        </Sheet>
    );
};
