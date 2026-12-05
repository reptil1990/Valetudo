import { RobotAttributeClass, StatusState } from "@api/RawRobotState";
import { describe, expect, it } from "vitest";
import { statusText } from "../statusText";

const status = (value: StatusState["value"], flag: string = "none", errorMessage?: string): StatusState => {
    return {
        __class: RobotAttributeClass.StatusState,
        metaData: {},
        value: value,
        flag: flag,
        ...(errorMessage !== undefined ? {error: {message: errorMessage}} : {}),
    } as StatusState;
};

describe("statusText", () => {
    it.each([
        ["error", "Error", "Robi needs attention"],
        ["docked", "Docked", "On the dock"],
        ["idle", "Idle", "Ready to clean"],
        ["returning", "Returning", "Heading to the dock"],
        ["cleaning", "Cleaning", "Full cleanup"],
        ["paused", "Paused", "Cleanup paused"],
        ["manual_control", "Manual control", "Remote controlled"],
        ["moving", "Moving", "On the way"],
    ] as [StatusState["value"], string, string][])("describes %s", (value, headline, detail) => {
        expect(statusText(status(value), "Robi")).toEqual({headline: headline, detail: detail});
    });

    it("uses the robot's error message as detail", () => {
        expect(statusText(status("error", "none", "Main brush jammed"), "Robi")).toEqual({
            headline: "Error",
            detail: "Main brush jammed",
        });
    });

    it.each([
        ["cleaning", "segment", "Segment cleanup"],
        ["cleaning", "zone", "Zone cleanup"],
        ["cleaning", "spot", "Spot cleanup"],
        ["cleaning", "mapping", "Mapping run"],
        ["moving", "target", "Going to target"],
        ["paused", "resumable", "Can be resumed"],
        ["docked", "resumable", "Can be resumed"],
    ] as [StatusState["value"], string, string][])("describes %s with the %s flag", (value, flag, detail) => {
        expect(statusText(status(value, flag), "Robi").detail).toBe(detail);
    });
});
