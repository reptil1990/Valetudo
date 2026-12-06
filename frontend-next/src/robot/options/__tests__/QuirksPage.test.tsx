import * as client from "@api/client";
import { Capability } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuirksPage from "../Quirks";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const turbo = {
    id: "1a2b3c",
    title: "Fan Speed Turbo",
    description: "Lets the max fan speed preset use the turbo level.",
    options: ["off", "on"],
    value: "off",
};

const carpet = {
    id: "9z8y7x",
    title: "Carpet Detection Sensitivity",
    description: "Adjust how sensitive the carpet detection is.",
    options: ["low", "medium", "high"],
    value: "medium",
};

const renderPage = (): void => {
    renderWithApi(<QuirksPage/>, [Capability.Quirks]);
};

describe("QuirksPage", () => {
    beforeEach(() => {
        resetResponses();
        vi.mocked(client.fetchQuirks).mockClear();
        vi.mocked(client.sendSetQuirkValueCommand).mockClear();
    });

    it("shows one row per quirk, sorted by title, with its description and value", async () => {
        responses.fetchQuirks = [turbo, carpet];
        renderPage();

        const rows = await screen.findAllByRole("group");
        expect(rows.map(row => row.getAttribute("aria-labelledby") && document.getElementById(row.getAttribute("aria-labelledby")!)?.textContent)).toEqual([
            "Carpet Detection Sensitivity", "Fan Speed Turbo",
        ]);

        const row = screen.getByRole("group", {name: "Fan Speed Turbo"});
        expect(within(row).getByText("Lets the max fan speed preset use the turbo level.")).toBeInTheDocument();
        expect(within(row).getByRole("button", {name: "off"})).toBeInTheDocument();
    });

    it("sends the quirk's id and the chosen option", async () => {
        const user = userEvent.setup();
        responses.fetchQuirks = [turbo, carpet];
        renderPage();

        const row = await screen.findByRole("group", {name: "Fan Speed Turbo"});
        await user.click(within(row).getByRole("button", {name: "off"}));

        const sheet = screen.getByRole("dialog", {name: "Fan Speed Turbo"});
        expect(within(sheet).getByRole("button", {name: "off", pressed: true})).toBeInTheDocument();

        responses.fetchQuirks = [{...turbo, value: "on"}, carpet];
        await user.click(within(sheet).getByRole("button", {name: "on"}));

        await waitFor(() => expect(vi.mocked(client.sendSetQuirkValueCommand).mock.calls[0]?.[0]).toEqual({id: "1a2b3c", value: "on"}));
        expect(await within(row).findByRole("button", {name: "on"})).toBeInTheDocument();
    });

    it("keeps the robot's value and shows a toast when setting a quirk fails", async () => {
        const user = userEvent.setup();
        responses.fetchQuirks = [turbo];
        vi.mocked(client.sendSetQuirkValueCommand).mockRejectedValueOnce(new Error("robot unreachable"));
        renderPage();

        const row = await screen.findByRole("group", {name: "Fan Speed Turbo"});
        await user.click(within(row).getByRole("button", {name: "off"}));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: "on"}));

        expect(await screen.findByRole("alert")).toHaveTextContent(/QuirksCapability.*robot unreachable/s);
        await waitFor(() => expect(within(row).getByRole("button", {name: "off"})).toBeEnabled());
    });

    it("explains an empty list", async () => {
        renderPage();

        expect(await screen.findByText("No quirks. You might want to reload")).toBeInTheDocument();
    });

    it("explains that a robot without the quirks capability has no quirks", async () => {
        renderWithApi(<QuirksPage/>, []);

        expect(await screen.findByText("This robot has no quirks.")).toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Quirks", level: 1})).toBeInTheDocument();
        expect(screen.queryByText("Error loading quirks.")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Refresh"})).not.toBeInTheDocument();
        expect(client.fetchQuirks).not.toHaveBeenCalled();
    });

    it("reports a loading error", async () => {
        vi.mocked(client.fetchQuirks).mockRejectedValueOnce(new Error("offline"));
        renderPage();

        expect(await screen.findByText("Error loading quirks.")).toBeInTheDocument();
    });

    it("reloads the quirks", async () => {
        const user = userEvent.setup();
        renderPage();
        await screen.findByText("No quirks. You might want to reload");

        responses.fetchQuirks = [turbo];
        await user.click(screen.getByRole("button", {name: "Refresh"}));

        expect(await screen.findByRole("group", {name: "Fan Speed Turbo"})).toBeInTheDocument();
    });

    it("explains quirks with the classic help text", async () => {
        const user = userEvent.setup();
        renderPage();

        await user.click(screen.getByRole("button", {name: "Help"}));

        expect(within(screen.getByRole("dialog", {name: "Quirks"})).getByText(
            "A quirk is a vendor, robot or firmware-specific tunable that doesn't fit into Valetudo (yet?)."
        )).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByText("No quirks. You might want to reload")).toBeInTheDocument());
    });
});
