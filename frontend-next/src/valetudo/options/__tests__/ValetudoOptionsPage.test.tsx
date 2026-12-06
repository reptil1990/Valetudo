import * as client from "@api/client";
import { Capability } from "@api/types";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../../robot/options/__tests__/apiMock";
import { ThemeProvider } from "../../../shell/ThemeProvider";
import ValetudoOptionsPage from "../../ValetudoOptionsPage";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../../robot/options/__tests__/apiMock");

    return mockClient(await importOriginal());
});

const renderPage = (capabilities: Capability[] = []): void => {
    renderWithApi(<ThemeProvider><ValetudoOptionsPage/></ThemeProvider>, capabilities);
};

const row = (name: string): HTMLElement => screen.getByRole("group", {name: name});

describe("ValetudoOptionsPage", () => {
    beforeEach(() => {
        resetResponses();
        Object.assign(responses, {
            fetchValetudoCustomizations: {friendlyName: ""},
            fetchUpdaterConfiguration: {updateProvider: "github"},
            fetchDefaultUi: {defaultUi: "glass"},
            fetchDuststreamingProperties: {width: 640, height: 480, duststreamerInstalled: false},
            fetchDuststreamingConfiguration: {enabled: false},
            fetchSystemRuntimeInfo: {execPath: "/usr/local/bin/valetudo"},
        });
        for (const fn of [client.sendRestoreDefaultConfigurationAction, client.sendValetudoCustomizations, client.sendUpdaterConfiguration, client.sendDuststreamingConfiguration, client.sendDefaultUi]) {
            vi.mocked(fn).mockClear();
        }
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows the header and no activation or analytics entries", async () => {
        renderPage();

        expect(screen.getByRole("heading", {name: "Valetudo options", level: 1})).toBeInTheDocument();
        expect(screen.getByText("Tunables and actions provided by Valetudo")).toBeInTheDocument();
        expect(screen.queryByText(/Analytics/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Activation/i)).not.toBeInTheDocument();
        await waitFor(() => expect(within(row("Update Channel")).getByRole("button", {name: "Release"})).toBeInTheDocument());
    });

    it("switches the theme", async () => {
        const user = userEvent.setup();
        renderPage();

        const theme = screen.getByRole("group", {name: "Theme"});
        expect(within(theme).getByRole("button", {name: "Auto"})).toHaveAttribute("aria-pressed", "true");

        await user.click(within(theme).getByRole("button", {name: "Dark"}));
        expect(within(theme).getByRole("button", {name: "Dark"})).toHaveAttribute("aria-pressed", "true");
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        expect(window.localStorage.getItem("valetudo-next-palette-mode")).toBe("\"dark\"");
        expect(window.localStorage.getItem("palette-mode")).toBeNull();

        await user.click(within(theme).getByRole("button", {name: "Light"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
    });

    it("restores the default configuration only after confirmation", async () => {
        const user = userEvent.setup();
        renderPage();

        const restore = row("Restore Default Configuration");
        expect(restore).toHaveAccessibleDescription("This will only affect Valetudo");

        await user.click(within(restore).getByRole("button", {name: "Go"}));
        const dialog = screen.getByRole("dialog", {name: "Restore default Valetudo configuration?"});
        expect(dialog).toHaveTextContent("Are you sure that you want to restore the default configuration? This will not affect Wi-Fi settings, Map data etc.");
        await user.click(within(dialog).getByRole("button", {name: "Cancel"}));
        expect(client.sendRestoreDefaultConfigurationAction).not.toHaveBeenCalled();

        await user.click(within(restore).getByRole("button", {name: "Go"}));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Restore"}));
        await waitFor(() => expect(client.sendRestoreDefaultConfigurationAction).toHaveBeenCalledTimes(1));
    });

    it("edits the friendly name with the classic character filter and length limit", async () => {
        const user = userEvent.setup();
        renderPage();

        const friendlyName = row("Custom Friendly Name");
        expect(friendlyName).toHaveAccessibleDescription("Set a custom friendly name for Network Advertisement, MQTT etc.");

        await user.click(await within(friendlyName).findByRole("button", {name: "Edit"}));
        const dialog = screen.getByRole("dialog", {name: "Custom Friendly Name"});
        expect(dialog).toHaveTextContent("Set a custom friendly name for Network Advertisement, MQTT etc.");

        const input = within(dialog).getByLabelText("Friendly name");
        await user.type(input, "Robbi_the robot! 2026-xx-yy-zz");
        expect(input).toHaveValue("Robbithe robot 2026-xx-y");

        responses.fetchValetudoCustomizations = {friendlyName: "Robbithe robot 2026-xx-y"};
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(client.sendValetudoCustomizations).toHaveBeenCalledWith({friendlyName: "Robbithe robot 2026-xx-y"});
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(row("Custom Friendly Name")).toHaveAccessibleDescription("Robbithe robot 2026-xx-y"));
    });

    it("discards friendly name edits on cancel", async () => {
        const user = userEvent.setup();
        responses.fetchValetudoCustomizations = {friendlyName: "Robbi"};
        renderPage();

        await waitFor(() => expect(row("Custom Friendly Name")).toHaveAccessibleDescription("Robbi"));
        await user.click(within(row("Custom Friendly Name")).getByRole("button", {name: "Edit"}));
        const input = within(screen.getByRole("dialog")).getByLabelText("Friendly name");
        expect(input).toHaveValue("Robbi");
        await user.type(input, "x");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Cancel"}));

        expect(client.sendValetudoCustomizations).not.toHaveBeenCalled();
    });

    it("selects the update channel", async () => {
        const user = userEvent.setup();
        renderPage();

        const channel = row("Update Channel");
        expect(channel).toHaveAccessibleDescription("Select the channel used by the inbuilt updater");

        await user.click(await within(channel).findByRole("button", {name: "Release"}));
        responses.fetchUpdaterConfiguration = {updateProvider: "github_nightly"};
        await user.click(within(screen.getByRole("dialog", {name: "Update Channel"})).getByRole("button", {name: "Nightly"}));

        expect(client.sendUpdaterConfiguration).toHaveBeenCalledWith({updateProvider: "github_nightly"});
        expect(await within(channel).findByRole("button", {name: "Nightly"})).toBeInTheDocument();
    });

    it("shows the default user interface and switches it", async () => {
        const user = userEvent.setup();
        renderPage();

        const defaultUi = row("Default user interface");
        expect(defaultUi).toHaveAccessibleDescription("Decides which interface opens at the robot's address. The other one stays available at /classic/ or /next/.");

        const button = await within(defaultUi).findByRole("button", {name: "Glass (new)"});
        await waitFor(() => expect(button).toBeEnabled());
        await user.click(button);
        responses.fetchDefaultUi = {defaultUi: "classic"};
        await user.click(within(screen.getByRole("dialog", {name: "Default user interface"})).getByRole("button", {name: "Classic"}));

        expect(client.sendDefaultUi).toHaveBeenCalledWith({defaultUi: "classic"});
        expect(await within(defaultUi).findByRole("button", {name: "Classic"})).toBeInTheDocument();
    });

    it("keeps the robot's default user interface and shows a toast when the write fails", async () => {
        const user = userEvent.setup();
        vi.mocked(client.sendDefaultUi).mockRejectedValueOnce(new Error("robot unreachable"));
        renderPage();

        const defaultUi = row("Default user interface");
        const button = await within(defaultUi).findByRole("button", {name: "Glass (new)"});
        await waitFor(() => expect(button).toBeEnabled());
        await user.click(button);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Classic"}));

        expect(await screen.findByRole("alert")).toHaveTextContent(/Default user interface.*robot unreachable/s);
        expect(await within(defaultUi).findByRole("button", {name: "Glass (new)"})).toBeEnabled();
    });

    it("offers camera streaming only with the dust streaming capability", async () => {
        renderPage();
        await waitFor(() => expect(within(row("Update Channel")).getByRole("button", {name: "Release"})).toBeInTheDocument());
        expect(screen.queryByRole("group", {name: "Camera Streaming"})).not.toBeInTheDocument();
    });

    it("enables camera streaming after the cooldown and shows the setup instructions", async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
        vi.spyOn(document, "hasFocus").mockReturnValue(true);
        renderPage([Capability.Duststreaming]);

        const streaming = row("Camera Streaming");
        expect(streaming).toHaveAccessibleDescription("See what your robot sees");
        await waitFor(() => expect(within(streaming).getByRole("button", {name: "Enable"})).toBeEnabled());

        await user.click(within(streaming).getByRole("button", {name: "Enable"}));
        const dialog = screen.getByRole("dialog", {name: "Are you sure you want to enable camera streaming?"});
        expect(await within(dialog).findByText(/Quick pause for a second/)).toBeInTheDocument();
        const confirm = within(dialog).getByRole("button", {name: "I understand (60s)"});
        expect(confirm).toBeDisabled();

        await act(async () => {
            vi.advanceTimersByTime(60_000);
        });
        responses.fetchDuststreamingConfiguration = {enabled: true};
        await user.click(within(dialog).getByRole("button", {name: "I understand"}));

        expect(client.sendDuststreamingConfiguration).toHaveBeenCalledWith({enabled: true});
        const instructions = screen.getByRole("dialog", {name: "You're not done yet!"});
        expect(await within(instructions).findByText(/\/usr\/local\/bin\/duststreamer/)).toBeInTheDocument();
        expect(within(instructions).getByRole("note")).toHaveTextContent("The slight clunkiness of this feature is not an oversight but by-design.");
        await user.click(within(instructions).getByRole("button", {name: "Understood"}));

        await waitFor(() => expect(within(row("Camera Streaming")).getByRole("button", {name: "Setup incomplete"})).toBeInTheDocument());
    });

    it("skips the cooldown when typing skip", async () => {
        const user = userEvent.setup();
        renderPage([Capability.Duststreaming]);

        await waitFor(() => expect(within(row("Camera Streaming")).getByRole("button", {name: "Enable"})).toBeEnabled());
        await user.click(within(row("Camera Streaming")).getByRole("button", {name: "Enable"}));
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByRole("button", {name: /^I understand \(\d+s\)$/})).toBeDisabled();

        for (const key of "skip") {
            fireEvent.keyDown(window, {key: key});
        }

        expect(within(dialog).getByRole("button", {name: "I understand"})).toBeEnabled();
    });

    it("disables camera streaming after confirmation", async () => {
        const user = userEvent.setup();
        responses.fetchDuststreamingConfiguration = {enabled: true};
        responses.fetchDuststreamingProperties = {width: 640, height: 480, duststreamerInstalled: true};
        renderPage([Capability.Duststreaming]);

        const streaming = row("Camera Streaming");
        await waitFor(() => expect(streaming).toHaveAccessibleDescription("Rockwell - Somebody's Watching Me ♫"));

        await user.click(within(streaming).getByRole("button", {name: "Disable"}));
        const dialog = screen.getByRole("dialog", {name: "Disable camera streaming?"});
        expect(dialog).toHaveTextContent("This will also delete the duststreamer, so that it cannot be re-enabled with HTTP access alone.");
        await user.click(within(dialog).getByRole("button", {name: "Disable"}));

        expect(client.sendDuststreamingConfiguration).toHaveBeenCalledWith({enabled: false});
    });
});
