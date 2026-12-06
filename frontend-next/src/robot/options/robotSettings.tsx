import {
    useAutoEmptyDockAutoEmptyDurationControlPropertiesQuery,
    useAutoEmptyDockAutoEmptyDurationMutation,
    useAutoEmptyDockAutoEmptyDurationQuery,
    useAutoEmptyDockAutoEmptyIntervalMutation,
    useAutoEmptyDockAutoEmptyIntervalPropertiesQuery,
    useAutoEmptyDockAutoEmptyIntervalQuery,
    useCameraLightControlMutation,
    useCameraLightControlQuery,
    useCarpetModeStateMutation,
    useCarpetModeStateQuery,
    useCarpetSensorModeMutation,
    useCarpetSensorModePropertiesQuery,
    useCarpetSensorModeQuery,
    useCleanRouteControlPropertiesQuery,
    useCleanRouteMutation,
    useCleanRouteQuery,
    useCollisionAvoidantNavigationControlMutation,
    useCollisionAvoidantNavigationControlQuery,
    useFloorMaterialDirectionAwareNavigationControlMutation,
    useFloorMaterialDirectionAwareNavigationControlQuery,
    useKeyLockStateMutation,
    useKeyLockStateQuery,
    useLocateMutation,
    useMopDockMopAutoDryingControlMutation,
    useMopDockMopAutoDryingControlQuery,
    useMopDockMopDryingTimeControlPropertiesQuery,
    useMopDockMopDryingTimeMutation,
    useMopDockMopDryingTimeQuery,
    useMopDockMopWashTemperatureMutation,
    useMopDockMopWashTemperaturePropertiesQuery,
    useMopDockMopWashTemperatureQuery,
    useMopExtensionControlMutation,
    useMopExtensionControlQuery,
    useMopExtensionFurnitureLegHandlingControlMutation,
    useMopExtensionFurnitureLegHandlingControlQuery,
    useMopTwistControlMutation,
    useMopTwistControlQuery,
    useObstacleAvoidanceControlMutation,
    useObstacleAvoidanceControlQuery,
    useObstacleImagesMutation,
    useObstacleImagesQuery,
    usePetObstacleAvoidanceControlMutation,
    usePetObstacleAvoidanceControlQuery,
} from "@api/hooks";
import { Capability, CleanRoute, CleanRouteControlProperties, MopDockMopDryingTimeControlProperties } from "@api/types";
import React from "react";
import { LinkRow, LinkSpec, SelectRow, SelectSpec, Supported, ToggleRow, ToggleSpec, TriggerRow, TriggerSpec } from "./rows";

export interface SettingEntry {
    /** The row is shown when any of these is supported */
    capabilities: Capability[];
    render: (supported: Supported) => React.ReactElement;
}

export interface SettingGroup {
    title: string;
    /** Related settings; the classic page separates them with spacers */
    sections: SettingEntry[][];
}

const toggle = (capability: Capability, spec: ToggleSpec): SettingEntry => {
    return {
        capabilities: [capability],
        render: supported => <ToggleRow spec={spec} supported={supported}/>,
    };
};

const select = <T extends string, P>(capability: Capability, spec: SelectSpec<T, P>): SettingEntry => {
    return {
        capabilities: [capability],
        render: () => <SelectRow spec={spec}/>,
    };
};

const trigger = (capability: Capability, spec: TriggerSpec): SettingEntry => {
    return {
        capabilities: [capability],
        render: () => <TriggerRow spec={spec}/>,
    };
};

const link = (capabilities: Capability[], spec: LinkSpec): SettingEntry => {
    return {
        capabilities: capabilities,
        render: supported => <LinkRow spec={spec} supported={supported}/>,
    };
};

const quoteLabels = (routes: CleanRoute[], labelOf: (route: CleanRoute) => string): string[] => {
    return routes.map(route => `"${labelOf(route)}"`);
};

// Labels, descriptions, option orders and grouping as in the classic frontend/src/robot/RobotOptions.tsx
export const robotOptionGroups: SettingGroup[] = [
    {
        title: "General",
        sections: [[
            trigger(Capability.Locate, {
                label: "Locate Robot",
                description: "The robot will play a sound to announce its location",
                buttonLabel: "Go",
                useMutation: useLocateMutation,
            }),
            toggle(Capability.KeyLock, {
                label: "Lock Keys",
                description: "Prevents the robot from being operated using its physical buttons.",
                useQuery: useKeyLockStateQuery,
                useMutation: useKeyLockStateMutation,
            }),
        ]],
    },
    {
        title: "Behavior",
        sections: [
            [
                toggle(Capability.CollisionAvoidantNavigation, {
                    label: "Collision-avoidant Navigation",
                    description: "Drive a more conservative route to reduce collisions. May cause missed spots.",
                    useQuery: useCollisionAvoidantNavigationControlQuery,
                    useMutation: useCollisionAvoidantNavigationControlMutation,
                }),
                toggle(Capability.FloorMaterialDirectionAwareNavigationControl, {
                    label: "Material-aligned Navigation",
                    description: "Clean along the direction of the configured/detected floor material (if applicable).",
                    useQuery: useFloorMaterialDirectionAwareNavigationControlQuery,
                    useMutation: useFloorMaterialDirectionAwareNavigationControlMutation,
                }),
                select(Capability.CleanRouteControl, {
                    label: "Clean Route",
                    description: (properties: CleanRouteControlProperties | undefined, labelOf) => {
                        let description = "Trade speed for thoroughness and vice-versa.";

                        if (properties && properties.mopOnly.length > 0) {
                            const labels = quoteLabels(properties.mopOnly, labelOf);
                            description += ` ${labels.join(", ")} only ${labels.length > 1 ? "apply" : "applies"} when mopping.`;
                        }

                        if (properties && properties.oneTime.length > 0) {
                            const labels = quoteLabels(properties.oneTime, labelOf);
                            description += ` ${labels.join(", ")} ${labels.length > 1 ? "are" : "is"} one-time only.`;
                        }

                        return description;
                    },
                    useProperties: useCleanRouteControlPropertiesQuery,
                    supportedValues: properties => properties.supportedRoutes,
                    order: {quick: 1, normal: 2, intensive: 3, deep: 4},
                    labels: {quick: "Quick", normal: "Normal", intensive: "Intensive", deep: "Deep"},
                    useValue: useCleanRouteQuery,
                    useMutation: useCleanRouteMutation,
                }),
            ],
            [
                toggle(Capability.CarpetModeControl, {
                    label: "Carpet Mode",
                    description: "When enabled, the vacuum will recognize carpets automatically and increase the suction.",
                    useQuery: useCarpetModeStateQuery,
                    useMutation: useCarpetModeStateMutation,
                }),
                select(Capability.CarpetSensorModeControl, {
                    label: "Carpet Sensor",
                    description: "Select what action the robot should take if it detects carpet while mopping.",
                    useProperties: useCarpetSensorModePropertiesQuery,
                    supportedValues: properties => properties.supportedModes,
                    order: {off: 4, detach: 3, avoid: 2, lift: 1},
                    labels: {off: "None", avoid: "Avoid Carpet", lift: "Lift Mop", detach: "Detach Mop"},
                    useValue: useCarpetSensorModeQuery,
                    useMutation: useCarpetSensorModeMutation,
                }),
            ],
            [
                toggle(Capability.MopExtensionControl, {
                    label: "Mop Extension",
                    description: "Extend the mop outwards to reach closer to walls and furniture.",
                    useQuery: useMopExtensionControlQuery,
                    useMutation: useMopExtensionControlMutation,
                }),
                toggle(Capability.MopTwistControl, {
                    label: "Mop Twist",
                    description: supported => {
                        if (supported(Capability.MopExtensionControl)) {
                            return "With the mop extended, twist the robot to further reach below furniture and other overhangs.";
                        }

                        return "Twist the robot to mop closer to walls and furniture. Will increase the cleanup duration.";
                    },
                    useQuery: useMopTwistControlQuery,
                    useMutation: useMopTwistControlMutation,
                }),
                toggle(Capability.MopExtensionFurnitureLegHandlingControl, {
                    label: "Mop Extension for Furniture Legs",
                    description: "Use the extending mop to mop up close to legs of chairs and tables.",
                    useQuery: useMopExtensionFurnitureLegHandlingControlQuery,
                    useMutation: useMopExtensionFurnitureLegHandlingControlMutation,
                }),
            ],
        ],
    },
    {
        title: "Perception",
        sections: [[
            toggle(Capability.ObstacleAvoidanceControl, {
                label: "Obstacle Avoidance",
                description: "Avoid obstacles using sensors such as lasers or cameras. May suffer from false positives.",
                useQuery: useObstacleAvoidanceControlQuery,
                useMutation: useObstacleAvoidanceControlMutation,
            }),
            toggle(Capability.PetObstacleAvoidanceControl, {
                label: "Pet Obstacle Avoidance",
                description: "Fine-tune obstacle avoidance to avoid obstacles left by pets. Will increase the general false positive rate.",
                useQuery: usePetObstacleAvoidanceControlQuery,
                useMutation: usePetObstacleAvoidanceControlMutation,
            }),
            toggle(Capability.ObstacleImages, {
                label: "Obstacle Images",
                description: "Take pictures of all encountered obstacles.",
                useQuery: useObstacleImagesQuery,
                useMutation: useObstacleImagesMutation,
            }),
            toggle(Capability.CameraLightControl, {
                label: "Camera Light",
                description: "Illuminate the dark to improve the AI image recognition obstacle avoidance.",
                useQuery: useCameraLightControlQuery,
                useMutation: useCameraLightControlMutation,
            }),
        ]],
    },
    {
        title: "Dock",
        sections: [
            [
                select(Capability.AutoEmptyDockAutoEmptyIntervalControl, {
                    label: "Dock Auto-Empty",
                    description: "Select if and/or how often the dock should auto-empty the robot.",
                    useProperties: useAutoEmptyDockAutoEmptyIntervalPropertiesQuery,
                    supportedValues: properties => properties.supportedIntervals,
                    order: {frequent: 1, normal: 2, infrequent: 3, off: 4},
                    labels: {frequent: "Frequent", normal: "Normal", infrequent: "Infrequent", off: "Off"},
                    useValue: useAutoEmptyDockAutoEmptyIntervalQuery,
                    useMutation: useAutoEmptyDockAutoEmptyIntervalMutation,
                }),
                select(Capability.AutoEmptyDockAutoEmptyDurationControl, {
                    label: "Auto-Empty Duration",
                    description: "Configure the duration of the auto-empty cycle.",
                    useProperties: useAutoEmptyDockAutoEmptyDurationControlPropertiesQuery,
                    supportedValues: properties => properties.supportedDurations,
                    order: {auto: 1, short: 2, medium: 3, long: 4},
                    labels: {auto: "Auto", short: "Short", medium: "Medium", long: "Long"},
                    useValue: useAutoEmptyDockAutoEmptyDurationQuery,
                    useMutation: useAutoEmptyDockAutoEmptyDurationMutation,
                }),
            ],
            [
                select(Capability.MopDockMopWashTemperatureControl, {
                    label: "Mop Wash Temperature",
                    description: "Select if and/or how much the dock should heat the water used to rinse the mop pads.",
                    useProperties: useMopDockMopWashTemperaturePropertiesQuery,
                    supportedValues: properties => properties.supportedTemperatures,
                    order: {cold: 1, warm: 2, hot: 3, scalding: 4, boiling: 5},
                    labels: {cold: "Cold", warm: "Warm", hot: "Hot", scalding: "Scalding", boiling: "Boiling"},
                    useValue: useMopDockMopWashTemperatureQuery,
                    useMutation: useMopDockMopWashTemperatureMutation,
                }),
                toggle(Capability.MopDockMopAutoDryingControl, {
                    label: "Mop Auto-Drying",
                    description: "Automatically dry the mop pads after a cleanup.",
                    useQuery: useMopDockMopAutoDryingControlQuery,
                    useMutation: useMopDockMopAutoDryingControlMutation,
                }),
                select(Capability.MopDockMopDryingTimeControl, {
                    label: "Mop Drying Time",
                    description: (properties: MopDockMopDryingTimeControlProperties | undefined) => {
                        let description = "Select how long the mop should be dried with hot air after a cleanup.";

                        if (properties?.supportedDurations?.includes("cold")) {
                            description += " \"Cold\" disables the heater and compensates with far longer runtimes.";
                        }

                        return description;
                    },
                    useProperties: useMopDockMopDryingTimeControlPropertiesQuery,
                    supportedValues: properties => properties.supportedDurations,
                    order: {"2h": 1, "3h": 2, "4h": 3, "5h": 4, quiet: 5, cold: 6},
                    labels: {"2h": "2 Hours", "3h": "3 Hours", "4h": "4 Hours", "5h": "5 Hours", quiet: "Quiet", cold: "Cold"},
                    useValue: useMopDockMopDryingTimeQuery,
                    useMutation: useMopDockMopDryingTimeMutation,
                }),
            ],
        ],
    },
    {
        title: "Misc",
        sections: [[
            link([Capability.SpeakerVolumeControl, Capability.SpeakerTest, Capability.VoicePackManagement, Capability.DoNotDisturb], {
                label: "System Options",
                description: supported => {
                    const parts = [];

                    if (supported(Capability.VoicePackManagement)) {
                        parts.push("Voice packs");
                    }
                    if (supported(Capability.DoNotDisturb)) {
                        parts.push("Do not disturb");
                    }
                    if (supported(Capability.SpeakerVolumeControl) && supported(Capability.SpeakerTest)) {
                        parts.push("Speaker settings");
                    }

                    return parts.join(", ");
                },
                to: "/options/robot/system",
            }),
            link([Capability.Quirks], {
                label: "Quirks",
                description: "Configure firmware-specific quirks",
                to: "/options/robot/quirks",
            }),
        ]],
    },
];

export const robotOptionCapabilities: Capability[] = Array.from(new Set(robotOptionGroups.flatMap(group => {
    return group.sections.flatMap(section => section.flatMap(entry => entry.capabilities));
})));
