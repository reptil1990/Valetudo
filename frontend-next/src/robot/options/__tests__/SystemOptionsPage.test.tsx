import * as client from "@api/client";
import { Capability } from "@api/types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SystemOptionsPage from "../SystemOptions";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const ALL = [Capability.SpeakerVolumeControl, Capability.SpeakerTest, Capability.VoicePackManagement, Capability.DoNotDisturb];
const originalTimeZone = process.env.TZ;

const renderPage = (capabilities: Capability[]): void => {
    renderWithApi(<SystemOptionsPage/>, capabilities);
};

const tile = (title: string): HTMLElement => {
    return screen.getByRole("region", {name: title});
};

describe("SystemOptionsPage", () => {
    beforeEach(() => {
        resetResponses();
        vi.mocked(client.fetchVoicePackManagementState).mockClear();
    });

    afterEach(() => {
        process.env.TZ = originalTimeZone;
    });

    it("offers no tile for unsupported capabilities", () => {
        renderPage([]);

        expect(screen.getByRole("heading", {name: "System options", level: 1})).toBeInTheDocument();
        expect(screen.queryByRole("region")).not.toBeInTheDocument();
    });

    it.each([
        [[Capability.SpeakerVolumeControl, Capability.SpeakerTest], "Speaker"],
        [[Capability.VoicePackManagement], "Voice packs"],
        [[Capability.DoNotDisturb], "Do not disturb"],
    ])("offers only the matching tile for %s", async (capabilities, title) => {
        renderPage(capabilities);

        expect(screen.getAllByRole("region").map(region => within(region).getAllByRole("heading")[0].textContent)).toEqual([title]);
        await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    });

    it("shows the speaker only when both volume control and the test sound exist, as the classic page does", () => {
        renderPage([Capability.SpeakerVolumeControl]);
        expect(screen.queryByRole("region", {name: "Speaker"})).not.toBeInTheDocument();
    });

    it("keeps the classic order of the tiles", async () => {
        renderPage(ALL);

        expect(screen.getAllByRole("region").map(region => within(region).getAllByRole("heading")[0].textContent)).toEqual([
            "Speaker", "Voice packs", "Do not disturb",
        ]);
        await waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    });

    it("sets the speaker volume on release and plays the test sound", async () => {
        const user = userEvent.setup();
        renderPage([Capability.SpeakerVolumeControl, Capability.SpeakerTest]);

        const slider = within(tile("Speaker")).getByRole("slider", {name: "Volume"});
        await waitFor(() => expect(slider).toHaveValue("60"));
        await waitFor(() => expect(slider).toBeEnabled());

        responses.fetchSpeakerVolumeState = {volume: 35};
        fireEvent.input(slider, {target: {value: "35"}});
        fireEvent.change(slider);

        await waitFor(() => expect(client.sendSpeakerVolume).toHaveBeenCalledWith(35));
        await waitFor(() => expect(slider).toHaveValue("35"));

        await user.click(within(tile("Speaker")).getByRole("button", {name: "Test sound volume"}));
        expect(client.sendSpeakerTestCommand).toHaveBeenCalledTimes(1);
    });

    it("sends the voice pack form as the classic page does", async () => {
        const user = userEvent.setup();
        renderPage([Capability.VoicePackManagement]);

        const voicePacks = tile("Voice packs");
        expect(await within(voicePacks).findByText("Current language: EN")).toBeInTheDocument();
        expect(within(voicePacks).getByLabelText("URL")).toHaveAttribute("placeholder", "https://");
        expect(within(voicePacks).getByLabelText("Language code")).toHaveAttribute("placeholder", "VA");

        await user.type(within(voicePacks).getByLabelText("URL"), "http://example.invalid/pack.pkg");
        await user.type(within(voicePacks).getByLabelText("Language code"), "VA");
        await user.type(within(voicePacks).getByLabelText("Hash"), "abc123");
        await user.click(within(voicePacks).getByRole("button", {name: "Set voice pack"}));

        expect(client.sendVoicePackManagementCommand).toHaveBeenCalledWith({
            action: "download",
            url: "http://example.invalid/pack.pkg",
            hash: "abc123",
            language: "VA",
        });
    });

    it("shows the download progress, locks the form and polls until the voice pack is installed", async () => {
        responses.fetchVoicePackManagementState = {currentLanguage: "EN", operationStatus: {type: "downloading", progress: 40}};
        renderPage([Capability.VoicePackManagement]);

        const voicePacks = tile("Voice packs");
        expect(await within(voicePacks).findByText("Downloading...")).toBeInTheDocument();
        expect(within(voicePacks).getByRole("progressbar")).toHaveAttribute("value", "40");
        expect(within(voicePacks).getByLabelText("URL")).toBeDisabled();

        responses.fetchVoicePackManagementState = {currentLanguage: "VA", operationStatus: {type: "idle"}};
        expect(await within(voicePacks).findByText("Current language: VA", {}, {timeout: 3000})).toBeInTheDocument();
        expect(within(voicePacks).queryByRole("progressbar")).not.toBeInTheDocument();
        expect(within(voicePacks).getByLabelText("URL")).toBeEnabled();
    });

    it("reports a failed voice pack installation", async () => {
        responses.fetchVoicePackManagementState = {currentLanguage: "EN", operationStatus: {type: "error"}};
        renderPage([Capability.VoicePackManagement]);

        expect(await within(tile("Voice packs")).findByText("Error installing voice pack. Check the log for details.")).toBeInTheDocument();
    });

    it("shows the do-not-disturb times in local time and applies them as UTC", async () => {
        process.env.TZ = "Asia/Kolkata";
        const user = userEvent.setup();
        renderPage([Capability.DoNotDisturb]);

        const dnd = tile("Do not disturb");
        const start = within(dnd).getByLabelText("Start time");
        const end = within(dnd).getByLabelText("End time");
        await waitFor(() => expect(start).toHaveValue("03:30"));
        expect(end).toHaveValue("14:00");
        expect(within(dnd).getByText("UTC: 22:00 — 08:30")).toBeInTheDocument();

        fireEvent.change(start, {target: {value: "04:00"}});
        expect(within(dnd).getByText("UTC: 22:30 — 08:30")).toBeInTheDocument();

        await user.click(within(dnd).getByRole("button", {name: "Apply"}));

        expect(client.sendDoNotDisturbConfiguration).toHaveBeenCalledWith({
            enabled: true,
            start: {hour: 22, minute: 30},
            end: {hour: 8, minute: 30},
        });
    });

    it("switches do-not-disturb off and locks the times", async () => {
        const user = userEvent.setup();
        renderPage([Capability.DoNotDisturb]);

        const dnd = tile("Do not disturb");
        const enabled = within(dnd).getByRole("switch", {name: "Enabled"});
        await waitFor(() => expect(enabled).toHaveAttribute("aria-checked", "true"));

        await user.click(enabled);
        expect(within(dnd).getByLabelText("Start time")).toBeDisabled();

        await user.click(within(dnd).getByRole("button", {name: "Apply"}));
        expect(client.sendDoNotDisturbConfiguration).toHaveBeenCalledWith(expect.objectContaining({enabled: false}));
    });

    it("shows a toast when applying do-not-disturb fails", async () => {
        const user = userEvent.setup();
        vi.mocked(client.sendDoNotDisturbConfiguration).mockRejectedValueOnce(new Error("robot unreachable"));
        renderPage([Capability.DoNotDisturb]);

        const dnd = tile("Do not disturb");
        await waitFor(() => expect(within(dnd).getByRole("switch", {name: "Enabled"})).toBeEnabled());
        await user.click(within(dnd).getByRole("button", {name: "Apply"}));

        expect(await screen.findByRole("alert")).toHaveTextContent(/DoNotDisturbCapability.*robot unreachable/s);
        expect(within(dnd).getByRole("button", {name: "Apply"})).toBeEnabled();
    });

    it("explains do-not-disturb and voice packs with the classic help texts", async () => {
        const user = userEvent.setup();
        renderPage(ALL);

        await user.click(within(tile("Do not disturb")).getByRole("button", {name: "Help"}));
        const help = screen.getByRole("dialog", {name: "Do not disturb"});
        expect(within(help).getByText(/DND times are evaluated and stored as UTC/)).toBeInTheDocument();
        await user.click(within(help).getByRole("button", {name: "Close"}));

        await user.click(within(tile("Voice packs")).getByRole("button", {name: "Help"}));
        expect(within(screen.getByRole("dialog", {name: "Voice packs"})).getByText(/Custom voice packs are a bit more complicated/)).toBeInTheDocument();
    });
});
