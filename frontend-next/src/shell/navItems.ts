import { Capability } from "@api/types";
import type { IconName } from "../components";
import { useCapabilitiesSupported } from "./CapabilitiesProvider";

export interface NavItem {
    to: string;
    label: string;
    icon: IconName;
}

const home: NavItem = {to: "/", label: "Home", icon: "home"};
const rooms: NavItem = {to: "/rooms", label: "Rooms", icon: "rooms"};
const drive: NavItem = {to: "/drive", label: "Drive", icon: "drive"};
const timers: NavItem = {to: "/timers", label: "Timers", icon: "timer"};
const consumables: NavItem = {to: "/consumables", label: "Consumables", icon: "consumables"};
const more: NavItem = {to: "/more", label: "More", icon: "more"};

export const useNavItems = (variant: "tabbar" | "rail"): NavItem[] => {
    const [segmentation, manualControl, highResManualControl, consumableMonitoring] = useCapabilitiesSupported(
        Capability.MapSegmentation,
        Capability.ManualControl,
        Capability.HighResolutionManualControl,
        Capability.ConsumableMonitoring
    );

    const items: NavItem[] = [home];
    if (segmentation) {
        items.push(rooms);
    }
    if (manualControl || highResManualControl) {
        items.push(drive);
    }
    if (variant === "rail") {
        items.push(timers);
        if (consumableMonitoring) {
            items.push(consumables);
        }
    }
    items.push(more);

    return items;
};
