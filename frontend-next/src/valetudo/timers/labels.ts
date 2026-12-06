import type { PresetValue } from "@api/RawRobotState";
import { ValetudoTimerActionType } from "@api/types";

// Monday first, as on the classic page; dow 0 is Sunday
export const weekdays = [
    {label: "Monday", dow: 1},
    {label: "Tuesday", dow: 2},
    {label: "Wednesday", dow: 3},
    {label: "Thursday", dow: 4},
    {label: "Friday", dow: 5},
    {label: "Saturday", dow: 6},
    {label: "Sunday", dow: 0},
];

export const timerActionLabels: Record<ValetudoTimerActionType, string> = {
    [ValetudoTimerActionType.FULL_CLEANUP]: "Full cleanup",
    [ValetudoTimerActionType.SEGMENT_CLEANUP]: "Segment cleanup",
};

// Same names and order as the classic presetUtils, which cannot be imported because its icons pull in MUI
export const presetLabels: Record<PresetValue, string> = {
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

export const sortPresets = (presets: PresetValue[]): PresetValue[] => {
    return [...presets].sort((a, b) => {
        return presetOrder.indexOf(a) - presetOrder.indexOf(b);
    });
};
