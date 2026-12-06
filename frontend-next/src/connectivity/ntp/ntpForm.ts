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

// The bounds are the old page's input limits
export const validateNtp = (config: NTPClientConfiguration): NtpErrors => {
    const errors: NtpErrors = {};

    if (config.enabled && config.server === "") {
        errors.server = REQUIRED;
    }
    if (!isPort(config.port)) {
        errors.port = PORT_RANGE;
    }
    if (!within(config.interval, HOUR, 24 * HOUR)) {
        errors.interval = "Enter between 1 and 24 hours";
    }
    if (!within(config.timeout, 5 * SECOND, 60 * SECOND)) {
        errors.timeout = "Enter between 5 and 60 seconds";
    }

    return errors;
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
