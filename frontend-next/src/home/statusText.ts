import { StatusState } from "@api/RawRobotState";

export interface StatusText {
    headline: string;
    detail: string;
}

// The backend sends these, but the shared type does not declare them
type StatusWithError = Omit<StatusState, "flag"> & {
    flag: StatusState["flag"] | "mapping";
    error?: { message?: string };
};

const headlines: Record<StatusState["value"], string> = {
    error: "Error",
    docked: "Docked",
    idle: "Idle",
    returning: "Returning",
    cleaning: "Cleaning",
    paused: "Paused",
    manual_control: "Manual control",
    moving: "Moving",
};

const defaultDetails: Record<Exclude<StatusState["value"], "error">, string> = {
    docked: "On the dock",
    idle: "Ready to clean",
    returning: "Heading to the dock",
    cleaning: "Full cleanup",
    paused: "Cleanup paused",
    manual_control: "Remote controlled",
    moving: "On the way",
};

const flagDetails: Record<Exclude<StatusWithError["flag"], "none">, string> = {
    zone: "Zone cleanup",
    segment: "Segment cleanup",
    spot: "Spot cleanup",
    target: "Going to target",
    resumable: "Can be resumed",
    mapping: "Mapping run",
};

export const statusText = (status: StatusState, robotName: string): StatusText => {
    const {value, flag, error} = status as StatusWithError;
    const headline = headlines[value] ?? value;

    if (value === "error") {
        return {headline: headline, detail: error?.message || `${robotName} needs attention`};
    }

    const detail = (flag !== "none" ? flagDetails[flag] : undefined) ?? defaultDetails[value] ?? "";

    return {headline: headline, detail: detail};
};
