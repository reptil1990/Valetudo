import * as client from "@api/client";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NetworkAdvertisementPage from "../NetworkAdvertisementPage";
import { renderWithApi, resetResponses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

describe("NetworkAdvertisementPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchNetworkAdvertisementConfiguration: {enabled: true},
            fetchNetworkAdvertisementProperties: {port: 80, zeroconfHostname: "valetudo-robot.local"},
        });
        vi.mocked(client.sendNetworkAdvertisementConfiguration).mockClear();
    });

    it("shows the zeroconf hostname read-only", async () => {
        renderWithApi(<NetworkAdvertisementPage/>);

        const hostname = await screen.findByLabelText("Zeroconf Hostname");
        expect(hostname).toHaveValue("valetudo-robot.local");
        expect(hostname).toHaveAttribute("readonly");
    });

    it("saves the switched state", async () => {
        const user = userEvent.setup();
        renderWithApi(<NetworkAdvertisementPage/>);

        const toggle = await screen.findByRole("switch", {name: "Network Advertisement enabled"});
        expect(screen.getByRole("button", {name: "Save configuration"})).toBeDisabled();
        await user.click(toggle);
        await user.click(screen.getByRole("button", {name: "Save configuration"}));

        await waitFor(() => expect(vi.mocked(client.sendNetworkAdvertisementConfiguration).mock.calls[0]?.[0]).toEqual({enabled: false}));
    });
});
