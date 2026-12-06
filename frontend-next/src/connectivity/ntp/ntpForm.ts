import { NTPClientConfiguration, NTPClientState } from "@api/types";
import { StatusTone } from "../Section";
import { isPort, numberToInput, PORT_RANGE, REQUIRED } from "../form/formUtils";

export type NtpField = "server" | "port" | "interval" | "timeout";
export type NtpErrors = Partial<Record<NtpField, string>>;

const HOUR = 3_600_000;
const SECOND = 1000;

export const msToHours = (ms: number): string => numberToInput(ms / HOUR);
export const msToSeconds = (ms: number): string => numberToInput(ms / SECOND);
export const hoursToMs = (value: string): number => HOUR * parseInt(value);
export const secondsToMs = (value: string): number => SECOND * parseInt(value);

const within = (value: number, min: number, max: number): boolean => Number.isFinite(value) && value >= min && value <= max;

/*
 * Blocks saving. An empty number field would be sent as null, which the robot refuses. The bounds are the old page's
 * input limits; they apply to what is typed, so a stored value outside them (e.g. from the config file) can be saved again.
 */
export const validateNtp = (config: NTPClientConfiguration, stored: NTPClientConfiguration): NtpErrors => {
    const errors: NtpErrors = {};
    const invalid = (key: "port" | "interval" | "timeout", inBounds: boolean): boolean => {
        return !Number.isFinite(config[key]) || (config[key] !== stored[key] && !inBounds);
    };

    if (invalid("port", isPort(config.port))) {
        errors.port = PORT_RANGE;
    }
    if (invalid("interval", within(config.interval, HOUR, 24 * HOUR))) {
        errors.interval = "Enter between 1 and 24 hours";
    }
    if (invalid("timeout", within(config.timeout, 5 * SECOND, 60 * SECOND))) {
        errors.timeout = "Enter between 5 and 60 seconds";
    }

    return errors;
};

// The robot accepts an empty server and the old page did not mark it, so this does not block saving
export const ntpHints = (config: NTPClientConfiguration): NtpErrors => {
    return config.enabled && config.server === "" ? {server: REQUIRED} : {};
};

export const ntpPayload = (config: NTPClientConfiguration): NTPClientConfiguration => {
    return {
        enabled: config.enabled,
        server: config.server,
        port: config.port,
        interval: config.interval,
        timeout: config.timeout,
    };
};

export const ntpStateTitle = (state: NTPClientState): string => {
    switch (state.__class) {
        case "ValetudoNTPClientErrorState":
            return `Error: ${state.type}`;
        case "ValetudoNTPClientEnabledState":
            return "Time sync enabled";
        case "ValetudoNTPClientDisabledState":
            return "Time sync disabled";
        case "ValetudoNTPClientSyncedState":
            return "Time sync successful";
    }
};

export const ntpStateTone = (state: NTPClientState): StatusTone => {
    switch (state.__class) {
        case "ValetudoNTPClientErrorState":
            return "danger";
        case "ValetudoNTPClientSyncedState":
            return "ok";
        default:
            return "neutral";
    }
};
