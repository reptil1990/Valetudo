import {
    usePresetSelectionMutation,
    usePresetSelectionsQuery,
    useRobotAttributeQuery,
} from "@api/hooks";
import { PresetSelectionState, PresetValue, RobotAttributeClass } from "@api/RawRobotState";
import { Capability } from "@api/types";
import React from "react";
import { Chip, IconName, Sheet, Tile } from "../components";
import styles from "./dashboard.module.css";

export type PresetCapability = Capability.FanSpeedControl | Capability.WaterUsageControl | Capability.OperationModeControl;

const presetConfig: Record<PresetCapability, { title: string, icon: IconName, type: PresetSelectionState["type"] }> = {
    [Capability.FanSpeedControl]: {title: "Fan speed", icon: "fan", type: "fan_speed"},
    [Capability.WaterUsageControl]: {title: "Water usage", icon: "water", type: "water_grade"},
    [Capability.OperationModeControl]: {title: "Mode", icon: "mode", type: "operation_mode"},
};

// Same names and order as the classic presetUtils, which cannot be imported because its icons pull in MUI
const presetLabels: Record<PresetValue, string> = {
    off: "Off",
    min: "Min",
    low: "Low",
    medium: "Medium",
    high: "High",
    max: "Max",
    turbo: "Turbo",
    custom: "Custom",
    vacuum_and_mop: "Vacuum & Mop",
    vacuum_then_mop: "Vacuum then Mop",
    vacuum: "Vacuum",
    mop: "Mop",
};

const presetOrder: PresetValue[] = ["off", "min", "low", "medium", "high", "max", "turbo", "vacuum", "vacuum_and_mop", "vacuum_then_mop", "mop"];

export interface PresetTileProps {
    capability: PresetCapability;
    span?: 1 | 2;
}

export const PresetTile = ({capability, span}: PresetTileProps): React.ReactElement => {
    const {title, icon, type} = presetConfig[capability];
    const [sheetOpen, setSheetOpen] = React.useState(false);

    const currentQuery = useRobotAttributeQuery(RobotAttributeClass.PresetSelectionState, attributes => {
        return attributes.find(attribute => {
            return attribute.type === type;
        });
    });
    const presetsQuery = usePresetSelectionsQuery(capability);
    const {mutate: selectPreset} = usePresetSelectionMutation(capability);

    const presets = React.useMemo(() => {
        return (presetsQuery.data ?? [])
            .filter(preset => {
                return preset !== "custom";
            })
            .sort((a, b) => {
                return presetOrder.indexOf(a) - presetOrder.indexOf(b);
            });
    }, [presetsQuery.data]);

    const current = currentQuery.data;

    if (currentQuery.isError || presetsQuery.isError || (current === undefined && !currentQuery.isPending)) {
        return (
            <Tile
                icon={icon}
                title={title}
                span={span}
                state="error"
                onRetry={() => {
                    void currentQuery.refetch();
                    void presetsQuery.refetch();
                }}
            />
        );
    }

    if (current === undefined || presetsQuery.isPending) {
        return <Tile icon={icon} title={title} span={span} state="loading"/>;
    }

    return (
        <>
            <Tile
                icon={icon}
                title={title}
                span={span}
                onClick={() => {
                    setSheetOpen(true);
                }}
            >
                <span className={styles.value}>{presetLabels[current.value] ?? current.value}</span>
            </Tile>
            <Sheet
                open={sheetOpen}
                title={title}
                onClose={() => {
                    setSheetOpen(false);
                }}
            >
                <div className={styles.chips}>
                    {presets.map(preset => (
                        <Chip
                            key={preset}
                            selected={preset === current.value}
                            onClick={() => {
                                selectPreset(preset);
                                setSheetOpen(false);
                            }}
                        >
                            {presetLabels[preset] ?? preset}
                        </Chip>
                    ))}
                </div>
            </Sheet>
        </>
    );
};
