import { usePresetSelectionsQuery } from "@api/hooks";
import type { PresetValue } from "@api/RawRobotState";
import { Capability, ValetudoTimerPreActionType } from "@api/types";
import React from "react";
import { Skeleton, Switch } from "../../components";
import { presetLabels, sortPresets } from "./labels";
import { Select } from "./Select";
import styles from "./Timers.module.css";

type PresetCapability = Capability.FanSpeedControl | Capability.WaterUsageControl | Capability.OperationModeControl;

export const preActionConfig: Record<ValetudoTimerPreActionType, { capability: PresetCapability, label: string }> = {
    [ValetudoTimerPreActionType.FAN_SPEED_CONTROL]: {capability: Capability.FanSpeedControl, label: "Set Fan to"},
    [ValetudoTimerPreActionType.WATER_USAGE_CONTROL]: {capability: Capability.WaterUsageControl, label: "Set Water to"},
    [ValetudoTimerPreActionType.OPERATION_MODE_CONTROL]: {capability: Capability.OperationModeControl, label: "Set Mode to"},
};

export interface PreActionControlProps {
    type: ValetudoTimerPreActionType;
    wasEnabled: boolean;
    params: Record<string, unknown>;
    /** Like the classic control: the pre-action is kept only when it is enabled and has a valid preset */
    setParams: (enabled: boolean, hasParams: boolean, params: Record<string, unknown>) => void;
}

export const PreActionControl = ({type, wasEnabled, params, setParams}: PreActionControlProps): React.ReactElement => {
    const {capability, label} = preActionConfig[type];
    const [enabled, setEnabled] = React.useState(wasEnabled);
    const [selectedPreset, setSelectedPreset] = React.useState<string>((params.value as string | undefined) ?? "");
    const {data: presets, isPending, isError} = usePresetSelectionsQuery(capability);

    const filteredPresets = React.useMemo(() => {
        return sortPresets((presets ?? []).filter((preset): preset is PresetValue => preset !== "custom"));
    }, [presets]);

    if (isError) {
        return <p className={styles.errorText}>{`Error loading ${capability}`}</p>;
    }

    if (isPending) {
        return <Skeleton height={44}/>;
    }

    const isPreset = (value: string): boolean => {
        return (filteredPresets as string[]).includes(value);
    };

    return (
        <div role="group" aria-label={label} className={styles.preAction}>
            <Switch
                label={label}
                checked={enabled}
                onChange={checked => {
                    setEnabled(checked);
                    setParams(checked, isPreset(selectedPreset), {value: selectedPreset});
                }}
            />
            <Select
                label="Preset"
                value={selectedPreset}
                placeholder="Select…"
                options={filteredPresets.map(preset => ({value: preset, label: presetLabels[preset]}))}
                onChange={value => {
                    setSelectedPreset(value);
                    setParams(enabled, isPreset(value), {value: value});
                }}
            />
        </div>
    );
};
