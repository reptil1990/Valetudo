import {
    useBasicControlMutation,
    useCurrentStatisticsQuery,
    useRobotAttributeQuery,
    useRobotInformationQuery,
    useRobotStatusQuery,
    useValetudoCustomizationsQuery,
} from "@api/hooks";
import { RobotAttributeClass, StatusState } from "@api/RawRobotState";
import type { BasicControlCommand } from "@api/client";
import { Capability } from "@api/types";
import React from "react";
import { CapsuleButton, Icon, IconName, Tile } from "../components";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./dashboard.module.css";
import { statusText } from "./statusText";

const START_STATES: StatusState["value"][] = ["idle", "docked", "paused", "error"];
const PAUSE_STATES: StatusState["value"][] = ["cleaning", "returning", "moving"];
const RESTING_STATES: StatusState["value"][] = ["docked", "idle"];

interface Action {
    command: BasicControlCommand;
    label: string;
    icon: IconName;
    enabled: boolean;
}

// Same enable rules as the classic BasicControls; the start/pause slot is the primary action
const actionsFor = ({value, flag}: StatusState): Action[] => {
    const primary: Action = PAUSE_STATES.includes(value) ?
        {command: "pause", label: "Pause", icon: "pause", enabled: true} :
        {command: "start", label: flag === "resumable" ? "Resume" : "Start", icon: "play", enabled: START_STATES.includes(value)};

    return [
        primary,
        {command: "stop", label: "Stop", icon: "stop", enabled: flag === "resumable" || !RESTING_STATES.includes(value)},
        {command: "home", label: "Dock", icon: "dock", enabled: value === "idle" || value === "error" || value === "paused"},
    ];
};

const formatDuration = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
        return `${minutes} min`;
    }

    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
};

// Its own component so the statistics are only polled while they are shown
const CurrentStatisticsLine = (): React.ReactElement | null => {
    const {data: statistics} = useCurrentStatisticsQuery();

    const parts = (statistics ?? []).flatMap(stat => {
        switch (stat.type) {
            case "time":
                return [formatDuration(stat.value)];
            case "area":
                return [`${(stat.value / 10000).toFixed(1)} m²`];
            default:
                return [];
        }
    });

    if (parts.length === 0) {
        return null;
    }

    return <p className={styles.stats}>{parts.join(" · ")}</p>;
};

const useRobotName = (): string => {
    const {data: customizations} = useValetudoCustomizationsQuery();
    const {data: robotInformation} = useRobotInformationQuery();

    return customizations?.friendlyName || robotInformation?.modelName || "Robot";
};

export interface StatusTileProps {
    span?: 1 | 2;
    className?: string;
}

export const StatusTile = ({span, className}: StatusTileProps): React.ReactElement => {
    const robotName = useRobotName();
    const {data: status, isError, refetch} = useRobotStatusQuery();
    const {data: batteries} = useRobotAttributeQuery(RobotAttributeClass.BatteryState);
    const {mutate, isPending: commandPending, variables: pendingCommand} = useBasicControlMutation();
    const [basicControl, currentStatistics] = useCapabilitiesSupported(
        Capability.BasicControl,
        Capability.CurrentStatistics
    );

    if (status === undefined) {
        return (
            <Tile
                span={span}
                className={className}
                title={robotName}
                state={isError ? "error" : "loading"}
                onRetry={() => {
                    void refetch();
                }}
            />
        );
    }

    const {headline, detail} = statusText(status, robotName);
    const battery = batteries?.[0];

    return (
        <Tile span={span} className={className}>
            <div className={styles.statusHead}>
                <h1 className={styles.robotName}>{robotName}</h1>
                {battery !== undefined && (
                    <span className={styles.battery}>
                        <Icon name="battery" size={18}/>
                        <span>{Math.round(battery.level)} %</span>
                        {battery.flag === "charging" && <span>· Charging</span>}
                    </span>
                )}
            </div>
            <p className={styles.headline}>{headline}</p>
            <p className={styles.detail}>{detail}</p>
            {currentStatistics && !RESTING_STATES.includes(status.value) && <CurrentStatisticsLine/>}
            {basicControl && (
                <div className={styles.actions}>
                    {actionsFor(status).map((action, index) => (
                        <CapsuleButton
                            key={action.command}
                            variant={index === 0 ? "primary" : "glass"}
                            icon={action.icon}
                            loading={commandPending && pendingCommand === action.command}
                            disabled={!action.enabled || commandPending}
                            onClick={() => {
                                mutate(action.command);
                            }}
                        >
                            {action.label}
                        </CapsuleButton>
                    ))}
                </div>
            )}
        </Tile>
    );
};
