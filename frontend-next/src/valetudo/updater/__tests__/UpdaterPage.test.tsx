import * as client from "@api/client";
import { UpdaterState } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../../robot/options/__tests__/apiMock";
import UpdaterPage from "../../UpdaterPage";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../../robot/options/__tests__/apiMock");

    return mockClient(await importOriginal());
});

const state = (partial: Partial<UpdaterState> & Pick<UpdaterState, "__class">): UpdaterState => {
    return {timestamp: "2026-12-06T10:00:00.000Z", metaData: {progress: undefined}, busy: false, ...partial};
};

const renderPage = (updaterState: UpdaterState): void => {
    responses.fetchUpdaterState = updaterState;
    renderWithApi(<UpdaterPage/>, []);
};

const status = (): HTMLElement => screen.getByRole("region", {name: "Status"});

describe("UpdaterPage", () => {
    beforeEach(() => {
        resetResponses();
        vi.mocked(client.sendUpdaterCommand).mockClear();
    });

    it("shows the idle state and checks for updates", async () => {
        const user = userEvent.setup();
        renderPage(state({__class: "ValetudoUpdaterIdleState", currentVersion: "2026.10.0-r2"}));

        expect(screen.getByRole("heading", {name: "Updater", level: 1})).toBeInTheDocument();
        expect(await within(status()).findByText(/You are currently running Valetudo 2026.10.0-r2\./)).toBeInTheDocument();
        expect(within(status()).getByText(/There may be newer versions of Valetudo available\./)).toBeInTheDocument();

        await user.click(within(status()).getByRole("button", {name: "Check for Updates"}));
        expect(vi.mocked(client.sendUpdaterCommand).mock.calls[0][0]).toBe("check");
        expect(client.sendUpdaterCommand).toHaveBeenCalledTimes(1);
    });

    it("shows a not-embedded error and still offers the check", async () => {
        renderPage(state({
            __class: "ValetudoUpdaterErrorState",
            type: "not_embedded",
            message: "Updating is only possible in embedded mode",
        }));

        const note = await within(status()).findByRole("note");
        expect(note).toHaveAttribute("data-variant", "error");
        expect(note).toHaveTextContent("Updating is only possible in embedded mode");
        expect(within(status()).getByRole("button", {name: "Check for Updates"})).toBeEnabled();
    });

    it("shows the latest-version state with a collapsed changelog and the check button", async () => {
        renderPage(state({
            __class: "ValetudoUpdaterNoUpdateRequiredState",
            currentVersion: "2026.10.0-r2",
            changelog: "## Fixes\n\n- Something",
        }));

        expect(await within(status()).findByText("You are already running the latest version of Valetudo (2026.10.0-r2)")).toBeInTheDocument();
        expect(within(status()).getByRole("button", {name: "Check for Updates"})).toBeEnabled();

        const changelog = screen.getByRole("region", {name: "Changelog for Valetudo 2026.10.0-r2"});
        const details = changelog.querySelector("details");
        expect(details).not.toBeNull();
        expect(details).not.toHaveAttribute("open");
    });

    it("shows no changelog tile when the latest-version state has none", async () => {
        renderPage(state({__class: "ValetudoUpdaterNoUpdateRequiredState", currentVersion: "2026.10.0-r2"}));

        expect(await within(status()).findByText(/already running the latest version/)).toBeInTheDocument();
        expect(screen.queryByRole("region", {name: /Changelog/})).not.toBeInTheDocument();
    });

    it("shows the changelog of a pending update and downloads it only after confirmation", async () => {
        const user = userEvent.setup();
        renderPage(state({
            __class: "ValetudoUpdaterApprovalPendingState",
            version: "2026.12.0",
            changelog: "## Breaking changes\n\nRead this.",
        }));

        const changelog = await screen.findByRole("region", {name: "Changelog for Valetudo 2026.12.0"});
        expect(await within(changelog).findByRole("heading", {name: "Breaking changes"})).toBeInTheDocument();
        expect(changelog.querySelector("details")).toBeNull();

        await user.click(within(status()).getByRole("button", {name: "Download Update"}));
        const dialog = screen.getByRole("dialog", {name: "Download Update?"});
        expect(dialog).toHaveTextContent("Do you want to download the displayed Valetudo update?");
        expect(dialog).toHaveTextContent("Please make sure to fully read the provided changelog as it may contain breaking changes as well as other relevant information.");
        expect(client.sendUpdaterCommand).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole("button", {name: "Cancel"}));
        expect(client.sendUpdaterCommand).not.toHaveBeenCalled();

        await user.click(within(status()).getByRole("button", {name: "Download Update"}));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Download"}));
        expect(vi.mocked(client.sendUpdaterCommand).mock.calls[0][0]).toBe("download");
        expect(client.sendUpdaterCommand).toHaveBeenCalledTimes(1);
    });

    it("shows the download progress", async () => {
        renderPage(state({
            __class: "ValetudoUpdaterDownloadingState",
            busy: true,
            version: "2026.12.0",
            metaData: {progress: 42},
        }));

        expect(await within(status()).findByText(/The Updater is currently downloading version/)).toBeInTheDocument();
        expect(within(status()).getByText("2026.12.0")).toBeInTheDocument();
        expect(within(status()).getByRole("progressbar", {name: "Download progress"})).toHaveAttribute("value", "42");
        expect(within(status()).queryByRole("button")).not.toBeInTheDocument();
    });

    it("shows an indeterminate progress while the download size is unknown", async () => {
        renderPage(state({__class: "ValetudoUpdaterDownloadingState", busy: true, version: "2026.12.0"}));

        expect(await within(status()).findByRole("progressbar", {name: "Download progress"})).not.toHaveAttribute("value");
    });

    it("warns before applying a downloaded update and applies it after confirmation", async () => {
        const user = userEvent.setup();
        renderPage(state({__class: "ValetudoUpdaterApplyPendingState", version: "2026.12.0"}));

        expect(await within(status()).findByText("Successfully downloaded 2026.12.0")).toBeInTheDocument();
        expect(within(status()).getByText(/Please keep in mind that each update can require troubleshooting post-update\./)).toBeInTheDocument();
        expect(within(status()).getByText(/Make sure that you've thoroughly read the changelog to be aware of possible breaking changes\./)).toBeInTheDocument();

        await user.click(within(status()).getByRole("button", {name: "Apply Update"}));
        const dialog = screen.getByRole("dialog", {name: "Apply Update?"});
        expect(dialog).toHaveTextContent("Do you want to apply the downloaded update? The robot may reboot during this procedure.");
        await user.click(within(dialog).getByRole("button", {name: "Apply"}));

        expect(vi.mocked(client.sendUpdaterCommand).mock.calls[0][0]).toBe("apply");
    });

    it("shows a busy state with a disabled button and without the apply warning", async () => {
        renderPage(state({__class: "ValetudoUpdaterApplyPendingState", busy: true, version: "2026.12.0"}));

        expect(await within(status()).findByText("The Updater is currently busy")).toBeInTheDocument();
        expect(within(status()).queryByText(/Please keep in mind/)).not.toBeInTheDocument();
        expect(within(status()).getByRole("button", {name: "Apply Update"})).toBeDisabled();
    });

    it("shows a busy check with a disabled check button", async () => {
        renderPage(state({__class: "ValetudoUpdaterIdleState", busy: true, currentVersion: "2026.10.0-r2"}));

        expect(await within(status()).findByText("The Updater is currently busy")).toBeInTheDocument();
        expect(within(status()).getByRole("button", {name: "Check for Updates"})).toBeDisabled();
    });

    it("shows the disabled state without any action", async () => {
        renderPage(state({__class: "ValetudoUpdaterDisabledState"}));

        expect(await within(status()).findByText("The Updater was disabled in the Valetudo config.")).toBeInTheDocument();
        expect(within(status()).queryByRole("button")).not.toBeInTheDocument();
    });

    it("reports a failed state request", async () => {
        vi.mocked(client.fetchUpdaterState).mockRejectedValueOnce(new Error("offline"));
        renderWithApi(<UpdaterPage/>, []);

        expect(await screen.findByText("Error loading Updater state")).toBeInTheDocument();
    });

    it("refetches the state on refresh and offers the updater help", async () => {
        const user = userEvent.setup();
        renderPage(state({__class: "ValetudoUpdaterIdleState", currentVersion: "2026.10.0-r2"}));
        await within(status()).findByText(/You are currently running/);
        vi.mocked(client.fetchUpdaterState).mockClear();

        await user.click(screen.getByRole("button", {name: "Refresh"}));
        await waitFor(() => expect(client.fetchUpdaterState).toHaveBeenCalledTimes(1));

        await user.click(screen.getByRole("button", {name: "Help"}));
        expect(screen.getByRole("dialog", {name: "Updater"})).toHaveTextContent("The Valetudo updater is a convenience feature");
    });
});
