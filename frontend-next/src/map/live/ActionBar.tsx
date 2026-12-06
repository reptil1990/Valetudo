import { useRobotStatusQuery } from "@api/hooks";
import type { StatusState } from "@api/RawRobotState";
import React from "react";
import { CapsuleButton, Skeleton } from "../../components";
import styles from "./ActionBar.module.css";

const START_STATES: StatusState["value"][] = ["idle", "docked", "paused", "returning", "error"];

// Same rule as the classic live map actions
export const useRobotCanStart = (): boolean => {
    const {data: status} = useRobotStatusQuery(state => {
        return state.value;
    });

    return status !== undefined && START_STATES.includes(status);
};

export const plural = (count: number, singular: string, pluralForm: string): string => {
    return `${count} ${count === 1 ? singular : pluralForm}`;
};

export interface ActionBarProps {
    hint?: string;
    /** Without its own glass, for a bar that sits inside a tile instead of floating over the map */
    inline?: boolean;
    children: React.ReactNode;
}

export const ActionBar = ({hint, inline = false, children}: ActionBarProps): React.ReactElement => {
    return (
        <div className={inline ? styles.inline : styles.bar} role="group" aria-label="Map actions">
            {hint !== undefined && <p className={styles.hint}>{hint}</p>}
            <div className={styles.buttons}>{children}</div>
        </div>
    );
};

export const ActionBarLoading = ({inline = false}: { inline?: boolean }): React.ReactElement => {
    return (
        <div className={inline ? styles.inline : styles.bar} aria-busy="true">
            <Skeleton height={44}/>
        </div>
    );
};

export const ActionBarError = ({what, onRetry, inline = false}: { what: string, onRetry: () => void, inline?: boolean }): React.ReactElement => {
    return (
        <div className={inline ? styles.inline : styles.bar} role="group" aria-label="Map actions">
            <div className={styles.buttons}>
                <p className={styles.error}>Couldn&apos;t load the {what} settings</p>
                <CapsuleButton icon="retry" onClick={onRetry}>Retry</CapsuleButton>
            </div>
        </div>
    );
};

export interface IterationStepperProps {
    value: number;
    max: number;
    onChange: (value: number) => void;
}

export const IterationStepper = ({value, max, onChange}: IterationStepperProps): React.ReactElement => {
    return (
        <CapsuleButton
            className={styles.stepper}
            aria-label={`Iterations: ${value}×`}
            title="Iteration count"
            onClick={() => {
                onChange(value % max + 1);
            }}
        >
            {`${value}×`}
        </CapsuleButton>
    );
};
