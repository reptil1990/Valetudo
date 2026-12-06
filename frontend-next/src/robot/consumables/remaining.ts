import type { ConsumableMeta, ConsumableState } from "@api/types";
import { convertSecondsToHumans } from "@classic/utils";

export interface Remaining {
    label: string;
    depleted: boolean;
    /** 0–100, when the share remaining is known */
    percent?: number;
}

// Same rules and wording as the classic consumables page
export const describeRemaining = (consumable: ConsumableMeta, state: ConsumableState): Remaining => {
    const depleted = state.remaining.value <= 0;
    let label = "Remaining: ";
    label += state.remaining.unit === "minutes" ? convertSecondsToHumans(60 * state.remaining.value, false) : `${state.remaining.value} %`;

    let share: number | undefined;
    if (consumable.unit === "percent") {
        share = state.remaining.value / 100;
    } else if (consumable.maxValue !== undefined) {
        share = state.remaining.value / consumable.maxValue;
    }

    return {
        label: depleted ? "Depleted" : label,
        depleted: depleted,
        percent: share !== undefined ? Math.min(Math.max(Math.round(share * 100), 0), 100) : undefined,
    };
};
