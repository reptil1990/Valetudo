import { useRobotAttributeQuery, useRobotInformationQuery } from "@api/hooks";
import {
    DockComponentStateAttributeType,
    DockComponentStateAttributeValue,
    DockStatusState,
    RobotAttributeClass,
} from "@api/RawRobotState";
import React from "react";
import { Tile } from "../components";
import { cx } from "../components/cx";
import styles from "./dashboard.module.css";

const dockStatusLabels: Record<DockStatusState["value"], string> = {
    idle: "Idle",
    pause: "Paused",
    emptying: "Emptying",
    cleaning: "Cleaning mop",
    drying: "Drying mop",
    error: "Error",
};

const componentOrder: DockComponentStateAttributeType[] = ["water_tank_clean", "water_tank_dirty", "detergent", "dustbag"];

const componentLabels: Record<DockComponentStateAttributeType, string> = {
    water_tank_clean: "Freshwater",
    water_tank_dirty: "Wastewater",
    detergent: "Detergent",
    dustbag: "Dustbag",
};

const componentStates: Record<DockComponentStateAttributeValue, { label: string, tone: "ok" | "warn" | "danger" | "unknown" }> = {
    ok: {label: "OK", tone: "ok"},
    empty: {label: "Empty", tone: "danger"},
    full: {label: "Full", tone: "danger"},
    missing: {label: "Missing", tone: "warn"},
    unknown: {label: "Unknown", tone: "unknown"},
};

const useDockData = () => {
    const statusQuery = useRobotAttributeQuery(RobotAttributeClass.DockStatusState);
    const componentsQuery = useRobotAttributeQuery(RobotAttributeClass.DockComponentState);
    const {data: robotInformation} = useRobotInformationQuery();

    const supportedTypes = robotInformation?.modelDetails?.supportedDockComponents ?? [];
    const reported = componentsQuery.data ?? [];
    const types = (supportedTypes.length > 0 ? supportedTypes : reported.map(component => component.type))
        .slice()
        .sort((a, b) => {
            return componentOrder.indexOf(a) - componentOrder.indexOf(b);
        });

    return {
        statusQuery: statusQuery,
        componentsQuery: componentsQuery,
        dockStatus: statusQuery.data?.[0],
        components: types.map(type => {
            return {
                type: type,
                value: reported.find(component => component.type === type)?.value ?? "unknown",
            };
        }),
    };
};

export const useDockTileVisible = (): boolean => {
    const {dockStatus, components} = useDockData();

    return dockStatus !== undefined || components.length > 0;
};

export const DockTile = ({span}: { span?: 1 | 2 }): React.ReactElement => {
    const {statusQuery, componentsQuery, dockStatus, components} = useDockData();

    if (statusQuery.isError || componentsQuery.isError) {
        return (
            <Tile
                icon="dock"
                title="Dock"
                span={span}
                state="error"
                onRetry={() => {
                    void statusQuery.refetch();
                }}
            />
        );
    }

    let headline: string;
    if (dockStatus !== undefined) {
        headline = dockStatusLabels[dockStatus.value] ?? dockStatus.value;
    } else {
        headline = components.every(component => component.value === "ok") ? "All good" : "Check the dock";
    }

    return (
        <Tile icon="dock" title="Dock" span={span}>
            <span className={styles.value}>{headline}</span>
            {components.length > 0 && (
                <ul className={styles.components}>
                    {components.map(component => {
                        const state = componentStates[component.value] ?? componentStates.unknown;

                        return (
                            <li key={component.type} className={styles.component}>
                                <span>{componentLabels[component.type] ?? component.type}</span>
                                <span className={cx(styles.componentState, styles[state.tone])}>{state.label}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Tile>
    );
};
