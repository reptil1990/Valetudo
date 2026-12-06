import * as client from "@api/client";
import { Capability } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RobotOptionsPage from "../RobotOptions";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

// Every capability the classic frontend/src/robot/RobotOptions.tsx checks, with the label of the row it shows for it.
// The last five only lead to the System options and Quirks pages.
const CLASSIC_ROBOT_OPTIONS: Array<[Capability, string]> = [
    [Capability.Locate, "Locate Robot"],
    [Capability.KeyLock, "Lock Keys"],
    [Capability.CollisionAvoidantNavigation, "Collision-avoidant Navigation"],
    [Capability.FloorMaterialDirectionAwareNavigationControl, "Material-aligned Navigation"],
    [Capability.CleanRouteControl, "Clean Route"],
    [Capability.CarpetModeControl, "Carpet Mode"],
    [Capability.CarpetSensorModeControl, "Carpet Sensor"],
    [Capability.MopExtensionControl, "Mop Extension"],
    [Capability.MopTwistControl, "Mop Twist"],
    [Capability.MopExtensionFurnitureLegHandlingControl, "Mop Extension for Furniture Legs"],
    [Capability.ObstacleAvoidanceControl, "Obstacle Avoidance"],
    [Capability.PetObstacleAvoidanceControl, "Pet Obstacle Avoidance"],
    [Capability.ObstacleImages, "Obstacle Images"],
    [Capability.CameraLightControl, "Camera Light"],
    [Capability.AutoEmptyDockAutoEmptyIntervalControl, "Dock Auto-Empty"],
    [Capability.AutoEmptyDockAutoEmptyDurationControl, "Auto-Empty Duration"],
    [Capability.MopDockMopWashTemperatureControl, "Mop Wash Temperature"],
    [Capability.MopDockMopAutoDryingControl, "Mop Auto-Drying"],
    [Capability.MopDockMopDryingTimeControl, "Mop Drying Time"],
    [Capability.SpeakerVolumeControl, "System Options"],
    [Capability.SpeakerTest, "System Options"],
    [Capability.VoicePackManagement, "System Options"],
    [Capability.DoNotDisturb, "System Options"],
    [Capability.Quirks, "Quirks"],
];

const ALL = CLASSIC_ROBOT_OPTIONS.map(([capability]) => capability);
const LINKS = ["System Options", "Quirks"];

const queryRow = (label: string): HTMLElement | null => {
    if (LINKS.includes(label)) {
        return screen.queryByRole("link", {name: label});
    }

    return screen.queryByRole("group", {name: label});
};

const getRow = (label: string): HTMLElement => {
    const row = queryRow(label);
    if (row === null) {
        throw new Error(`No row "${label}"`);
    }

    return row;
};

const renderPage = (capabilities: Capability[]): void => {
    renderWithApi(<RobotOptionsPage/>, capabilities);
};

describe("RobotOptionsPage", () => {
    beforeEach(() => {
        resetResponses();
        vi.mocked(client.sendKeyLockEnable).mockClear();
    });

    it("covers all 24 capabilities of the classic page", () => {
        expect(new Set(ALL).size).toBe(24);
    });

    it.each(CLASSIC_ROBOT_OPTIONS)("offers a row for %s when supported, and only that row", async (capability, label) => {
        renderPage([capability]);

        expect(getRow(label)).toBeInTheDocument();
        expect(screen.queryAllByRole("group").length + screen.queryAllByRole("link").length).toBe(1);
        await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    });

    it.each(CLASSIC_ROBOT_OPTIONS.filter(([, label]) => label !== "System Options"))(
        "offers no row for %s when it is not supported",
        async (capability, label) => {
            renderPage(ALL.filter(other => other !== capability));

            expect(screen.getByRole("heading", {name: "Robot options", level: 1})).toBeInTheDocument();
            expect(queryRow(label)).not.toBeInTheDocument();
            await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
        }
    );

    it("offers no System Options link without any of its four capabilities", () => {
        renderPage(ALL.filter(capability => {
            return ![Capability.SpeakerVolumeControl, Capability.SpeakerTest, Capability.VoicePackManagement, Capability.DoNotDisturb].includes(capability);
        }));

        expect(queryRow("System Options")).not.toBeInTheDocument();
    });

    it("shows no group without supported settings", () => {
        renderPage([]);

        expect(screen.queryByRole("region")).not.toBeInTheDocument();
        expect(screen.queryByRole("group")).not.toBeInTheDocument();
    });

    it("keeps the classic grouping and order", async () => {
        renderPage(ALL);

        const regions = screen.getAllByRole("region");
        expect(regions.map(region => within(region).getByRole("heading").textContent)).toEqual([
            "General", "Behavior", "Perception", "Dock", "Misc",
        ]);

        const labelsIn = (title: string): string[] => {
            const region = screen.getByRole("region", {name: title});
            const rows = within(region).queryAllByRole("group").map(group => {
                return group.querySelector("[id]")?.textContent ?? "";
            });
            const links = within(region).queryAllByRole("link").map(link => {
                return document.getElementById(link.getAttribute("aria-labelledby") ?? "")?.textContent ?? "";
            });

            return [...rows, ...links];
        };

        expect(labelsIn("General")).toEqual(["Locate Robot", "Lock Keys"]);
        expect(labelsIn("Behavior")).toEqual([
            "Collision-avoidant Navigation", "Material-aligned Navigation", "Clean Route",
            "Carpet Mode", "Carpet Sensor",
            "Mop Extension", "Mop Twist", "Mop Extension for Furniture Legs",
        ]);
        expect(labelsIn("Perception")).toEqual(["Obstacle Avoidance", "Pet Obstacle Avoidance", "Obstacle Images", "Camera Light"]);
        expect(labelsIn("Dock")).toEqual([
            "Dock Auto-Empty", "Auto-Empty Duration", "Mop Wash Temperature", "Mop Auto-Drying", "Mop Drying Time",
        ]);
        expect(labelsIn("Misc")).toEqual(["System Options", "Quirks"]);
        await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    });

    it("shows the classic help texts", async () => {
        renderPage(ALL);

        expect(within(getRow("Lock Keys")).getByText("Prevents the robot from being operated using its physical buttons.")).toBeInTheDocument();
        expect(within(getRow("Locate Robot")).getByText("The robot will play a sound to announce its location")).toBeInTheDocument();
        expect(within(getRow("Carpet Sensor")).getByText("Select what action the robot should take if it detects carpet while mopping.")).toBeInTheDocument();
        expect(within(getRow("Mop Twist")).getByText(
            "With the mop extended, twist the robot to further reach below furniture and other overhangs."
        )).toBeInTheDocument();
        expect(within(getRow("Quirks")).getByText("Configure firmware-specific quirks")).toBeInTheDocument();
        await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    });

    it("describes Mop Twist without the mop extension like the classic page", () => {
        renderPage([Capability.MopTwistControl]);

        expect(within(getRow("Mop Twist")).getByText(
            "Twist the robot to mop closer to walls and furniture. Will increase the cleanup duration."
        )).toBeInTheDocument();
    });

    it("lists what the System Options page offers", () => {
        renderPage([Capability.VoicePackManagement, Capability.DoNotDisturb, Capability.SpeakerVolumeControl, Capability.SpeakerTest]);

        const link = getRow("System Options");
        expect(link).toHaveAttribute("href", "/options/robot/system");
        expect(within(link).getByText("Voice packs, Do not disturb, Speaker settings")).toBeInTheDocument();
    });

    it("leaves speaker settings out of the System Options summary unless both speaker capabilities exist", () => {
        renderPage([Capability.SpeakerVolumeControl, Capability.DoNotDisturb]);

        expect(within(getRow("System Options")).getByText("Do not disturb")).toBeInTheDocument();
    });

    it("links to the quirks page", () => {
        renderPage([Capability.Quirks]);

        expect(getRow("Quirks")).toHaveAttribute("href", "/options/robot/quirks");
    });

    it("locates the robot", async () => {
        const user = userEvent.setup();
        renderPage([Capability.Locate]);

        await user.click(within(getRow("Locate Robot")).getByRole("button", {name: "Go"}));

        expect(client.sendLocateCommand).toHaveBeenCalledTimes(1);
    });

    it("switches a toggle setting", async () => {
        const user = userEvent.setup();
        renderPage([Capability.KeyLock]);

        const toggle = within(getRow("Lock Keys")).getByRole("switch", {name: "Lock Keys"});
        await waitFor(() => expect(toggle).toBeEnabled());
        expect(toggle).toHaveAttribute("aria-checked", "false");

        responses.fetchKeyLockState = {enabled: true};
        await user.click(toggle);

        expect(client.sendKeyLockEnable).toHaveBeenCalledWith(true);
        await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
        expect(toggle).toBeEnabled();
    });

    it("returns a toggle to the robot's value and shows a toast when the write fails", async () => {
        const user = userEvent.setup();
        let rejectWrite: (error: Error) => void = () => undefined;
        vi.mocked(client.sendKeyLockEnable).mockImplementationOnce(() => {
            return new Promise((_, reject) => {
                rejectWrite = reject;
            });
        });
        renderPage([Capability.KeyLock]);

        const toggle = within(getRow("Lock Keys")).getByRole("switch", {name: "Lock Keys"});
        await waitFor(() => expect(toggle).toBeEnabled());
        await user.click(toggle);

        expect(toggle).toHaveAttribute("aria-checked", "true");
        expect(toggle).toBeDisabled();

        rejectWrite(new Error("robot unreachable"));

        expect(await screen.findByRole("alert")).toHaveTextContent(/KeyLockCapability.*robot unreachable/s);
        expect(toggle).toHaveAttribute("aria-checked", "false");
        expect(toggle).toBeEnabled();
    });

    it("shows an error instead of the switch when the setting cannot be loaded", async () => {
        vi.mocked(client.fetchKeyLockState).mockRejectedValueOnce(new Error("offline"));
        renderPage([Capability.KeyLock]);

        expect(await within(getRow("Lock Keys")).findByText("Error")).toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    });

    it("offers the supported values of a select setting in the classic order and sends the chosen one", async () => {
        const user = userEvent.setup();
        renderPage([Capability.CarpetSensorModeControl]);

        const row = getRow("Carpet Sensor");
        const button = await within(row).findByRole("button", {name: "Avoid Carpet"});
        await waitFor(() => expect(button).toBeEnabled());

        await user.click(button);
        const sheet = screen.getByRole("dialog", {name: "Carpet Sensor"});
        const options = within(sheet).getAllByRole("button").filter(option => option.hasAttribute("aria-pressed"));
        expect(options.map(option => option.textContent)).toEqual([
            "Lift Mop", "Avoid Carpet", "Detach Mop", "None",
        ]);
        expect(within(sheet).getByRole("button", {name: "Avoid Carpet", pressed: true})).toBeInTheDocument();

        responses.fetchCarpetSensorMode = "lift";
        await user.click(within(sheet).getByRole("button", {name: "Lift Mop"}));

        expect(client.sendCarpetSensorMode).toHaveBeenCalledWith({mode: "lift"});
        expect(await within(row).findByRole("button", {name: "Lift Mop"})).toBeInTheDocument();
    });

    it("returns a select setting to the robot's value and shows a toast when the write fails", async () => {
        const user = userEvent.setup();
        vi.mocked(client.sendAutoEmptyDockAutoEmptyInterval).mockRejectedValueOnce(new Error("robot unreachable"));
        renderPage([Capability.AutoEmptyDockAutoEmptyIntervalControl]);

        const row = getRow("Dock Auto-Empty");
        const button = await within(row).findByRole("button", {name: "Normal"});
        await waitFor(() => expect(button).toBeEnabled());
        await user.click(button);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Frequent"}));

        expect(await screen.findByRole("alert")).toHaveTextContent(/AutoEmptyDockAutoEmptyIntervalControlCapability.*robot unreachable/s);
        expect(await within(row).findByRole("button", {name: "Normal"})).toBeEnabled();
    });

    it("orders every select setting like the classic page", async () => {
        const user = userEvent.setup();
        renderPage(ALL);

        const optionsOf = async (label: string, current: string): Promise<string[]> => {
            const button = await within(getRow(label)).findByRole("button", {name: current});
            await waitFor(() => expect(button).toBeEnabled());
            await user.click(button);
            const sheet = screen.getByRole("dialog", {name: label});
            const options = within(sheet).getAllByRole("button").filter(option => option.hasAttribute("aria-pressed"));
            const labels = options.map(option => option.textContent ?? "");
            await user.click(within(sheet).getByRole("button", {name: "Close"}));

            return labels;
        };

        expect(await optionsOf("Dock Auto-Empty", "Normal")).toEqual(["Frequent", "Normal", "Infrequent", "Off"]);
        expect(await optionsOf("Auto-Empty Duration", "Auto")).toEqual(["Auto", "Short", "Medium", "Long"]);
        expect(await optionsOf("Mop Wash Temperature", "Warm")).toEqual(["Cold", "Warm", "Hot"]);
        expect(await optionsOf("Clean Route", "Normal")).toEqual(["Quick", "Normal", "Deep"]);
        expect(await optionsOf("Mop Drying Time", "3 Hours")).toEqual(["2 Hours", "3 Hours", "4 Hours"]);
    });

    it("describes clean routes that only apply when mopping or only once", async () => {
        responses.fetchCleanRouteControlProperties = {
            supportedRoutes: ["quick", "normal", "intensive", "deep"],
            mopOnly: ["deep"],
            oneTime: ["intensive", "deep"],
        };
        renderPage([Capability.CleanRouteControl]);

        expect(await within(getRow("Clean Route")).findByText(
            "Trade speed for thoroughness and vice-versa. \"Deep\" only applies when mopping. \"Intensive\", \"Deep\" are one-time only."
        )).toBeInTheDocument();
    });

    it("mentions the cold drying mode when the dock has it", async () => {
        responses.fetchMopDockMopDryingTimeControlProperties = {supportedDurations: ["2h", "cold"]};
        renderPage([Capability.MopDockMopDryingTimeControl]);

        expect(await within(getRow("Mop Drying Time")).findByText(
            "Select how long the mop should be dried with hot air after a cleanup. \"Cold\" disables the heater and compensates with far longer runtimes."
        )).toBeInTheDocument();
    });
});
