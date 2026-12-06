import * as client from "@api/client";
import { Capability } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WifiPage from "../WifiPage";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const save = (): HTMLElement => screen.getByRole("button", {name: "Save configuration"});

const capabilities = [Capability.WifiConfiguration, Capability.WifiScan];

describe("WifiPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchWifiStatus: {state: "connected", details: {ssid: "Home", signal: -60, ips: ["192.168.1.20", "fe80::1"]}},
            fetchWifiConfigurationProperties: {provisionedReconfigurationSupported: true},
            fetchWifiScan: [
                {bssid: "a", details: {ssid: "Neighbour", signal: -85}},
                {bssid: "b", details: {ssid: "Office", signal: -50}},
            ],
        });
        vi.mocked(client.sendWifiConfiguration).mockClear();
    });

    it("shows the connected network, signal and addresses", async () => {
        renderWithApi(<WifiPage/>, capabilities);

        expect(await screen.findByText("Home")).toBeInTheDocument();
        expect(screen.getByText("-60 dBm")).toBeInTheDocument();
        expect(screen.getByText("192.168.1.20")).toBeInTheDocument();
        expect(screen.getByText("fe80::1")).toBeInTheDocument();
    });

    it("needs SSID and password before saving", async () => {
        const user = userEvent.setup();
        renderWithApi(<WifiPage/>, capabilities);

        const ssid = await screen.findByLabelText("SSID/Wi-Fi name");
        expect(save()).toBeDisabled();
        await user.type(ssid, "Office");
        expect(save()).toBeDisabled();
        await user.type(screen.getByLabelText("PSK/Password"), "password1");
        expect(save()).toBeEnabled();
    });

    it("asks with the old warning before applying, then tells the user to reconnect", async () => {
        const user = userEvent.setup();
        renderWithApi(<WifiPage/>, capabilities);

        await user.type(await screen.findByLabelText("SSID/Wi-Fi name"), "Office");
        await user.type(screen.getByLabelText("PSK/Password"), "password1");
        await user.click(save());

        const sheet = screen.getByRole("dialog", {name: "Apply new Wi-Fi configuration?"});
        expect(sheet).toHaveTextContent("Are you sure you want to apply the new Wifi settings?");
        expect(sheet).toHaveTextContent("You can always revert back to the integrated Wifi Hotspot.");
        await user.click(within(sheet).getByRole("button", {name: "Cancel"}));
        expect(client.sendWifiConfiguration).not.toHaveBeenCalled();

        await user.click(save());
        await user.click(within(screen.getByRole("dialog", {name: "Apply new Wi-Fi configuration?"})).getByRole("button", {name: "Yes"}));

        await waitFor(() => expect(vi.mocked(client.sendWifiConfiguration).mock.calls[0]?.[0]).toEqual({
            ssid: "Office",
            credentials: {type: "wpa2_psk", typeSpecificSettings: {password: "password1"}},
        }));
        const final = await screen.findByRole("dialog", {name: "New Wifi configuration is applying"});
        expect(final).toHaveTextContent("you will most likely need to change the URL");
    });

    it("fills the SSID from the scan results, strongest first", async () => {
        const user = userEvent.setup();
        renderWithApi(<WifiPage/>, capabilities);

        const list = await screen.findByRole("region", {name: "Wi-Fi networks"});
        const networks = await within(list).findAllByRole("button", {name: /dBm/});
        expect(networks.map(n => n.textContent)).toEqual(["Office-50 dBm", "Neighbour-85 dBm"]);

        await user.click(networks[1]);
        expect(screen.getByLabelText("SSID/Wi-Fi name")).toHaveValue("Neighbour");
    });

    it("offers no scan without the scan capability", async () => {
        renderWithApi(<WifiPage/>, [Capability.WifiConfiguration]);

        await screen.findByLabelText("SSID/Wi-Fi name");
        expect(screen.queryByRole("region", {name: "Wi-Fi networks"})).not.toBeInTheDocument();
        expect(client.fetchWifiScan).not.toHaveBeenCalled();
    });

    it("explains the Wi-Fi reset when the robot cannot be reconfigured", async () => {
        responses.fetchWifiConfigurationProperties = {provisionedReconfigurationSupported: false};
        renderWithApi(<WifiPage/>, capabilities);

        expect(await screen.findByText(/you need to do a Wi-Fi reset/)).toBeInTheDocument();
        expect(screen.queryByLabelText("SSID/Wi-Fi name")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Save configuration"})).not.toBeInTheDocument();
    });

    it("says so when the robot has no Wi-Fi configuration", async () => {
        renderWithApi(<WifiPage/>, []);

        expect(await screen.findByText("This robot does not support Wi-Fi configuration.")).toBeInTheDocument();
    });
});
