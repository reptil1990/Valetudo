import { Capability } from "@api/types";
import { screen, within } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConnectivityPage from "../ConnectivityPage";
import { renderWithApi, resetResponses } from "./apiMock";
import { storedMqtt } from "./fixtures";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

describe("ConnectivityPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchWifiStatus: {state: "connected", details: {ssid: "Home", signal: -60}},
            fetchMQTTConfiguration: storedMqtt(),
            fetchMQTTStatus: {
                state: "ready",
                stats: {messages: {count: {received: 0, sent: 0}, bytes: {received: 0, sent: 0}}, connection: {connects: 0, disconnects: 0, reconnects: 0, errors: 0}},
            },
            fetchNTPClientStatus: {state: {__class: "ValetudoNTPClientSyncedState", timestamp: "", offset: 1}, robotTime: ""},
            fetchNetworkAdvertisementConfiguration: {enabled: true},
            fetchHTTPBasicAuthConfiguration: {enabled: false, username: "valetudo", password: ""},
        });
    });

    it("links every area with its description and current status", async () => {
        renderWithApi(<ConnectivityPage/>, [Capability.WifiConfiguration]);

        const expectations: Array<[string, string, string, string]> = [
            ["Wi-Fi Connectivity", "/options/connectivity/wifi", "Check connection details and modify the configuration", "Home"],
            ["MQTT Connectivity", "/options/connectivity/mqtt", "Connect Valetudo to your MQTT Broker", "Connected"],
            ["NTP Connectivity", "/options/connectivity/ntp", "Configure the integrated Network Time Protocol (NTP) client", "Time sync successful"],
            ["Network Advertisement", "/options/connectivity/networkadvertisement", "Control Bonjour/mDNS and SSDP/UPnP discoverability", "Enabled"],
            ["Auth Settings", "/options/connectivity/auth", "Restrict access to Valetudo", "Disabled"],
        ];

        for (const [name, href, description, status] of expectations) {
            const link = screen.getByRole("link", {name: new RegExp(`^${name}`)});
            expect(link).toHaveAttribute("href", href);
            expect(link).toHaveTextContent(description);
            expect(await within(link).findByText(status)).toBeInTheDocument();
        }
    });

    it("shows MQTT as disabled when it is switched off", async () => {
        resetResponses({
            fetchMQTTConfiguration: {...storedMqtt(), enabled: false},
            fetchMQTTStatus: {state: "disconnected", stats: {}},
            fetchNTPClientStatus: {state: {__class: "ValetudoNTPClientDisabledState", timestamp: ""}, robotTime: ""},
            fetchNetworkAdvertisementConfiguration: {enabled: true},
            fetchHTTPBasicAuthConfiguration: {enabled: true, username: "valetudo", password: ""},
        });
        renderWithApi(<ConnectivityPage/>, []);

        const mqtt = screen.getByRole("link", {name: /^MQTT Connectivity/});
        expect(await within(mqtt).findByText("Disabled")).toBeInTheDocument();
        expect(await within(screen.getByRole("link", {name: /^Auth Settings/})).findByText("Enabled")).toBeInTheDocument();
    });

    it("hides Wi-Fi without the Wi-Fi configuration capability", () => {
        renderWithApi(<ConnectivityPage/>, []);

        expect(screen.queryByRole("link", {name: /^Wi-Fi Connectivity/})).not.toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Connectivity options"})).toBeInTheDocument();
    });
});
