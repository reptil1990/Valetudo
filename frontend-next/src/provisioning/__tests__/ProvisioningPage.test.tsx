import * as client from "@api/client";
import { Capability, ValetudoWifiNetwork } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, resetResponses, responses, unlisted } from "../../shell/__tests__/appHarness";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../shell/__tests__/apiStub");

    return mockClient(await importOriginal());
});

vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const network = (ssid: string | undefined, signal?: number): ValetudoWifiNetwork => {
    return {bssid: `${ssid}-${signal}`, details: {ssid: ssid, signal: signal}};
};

const setUp = (capabilities: Capability[]): void => {
    responses.fetchCapabilities = [Capability.WifiConfiguration, ...capabilities];
    responses.fetchValetudoInformation = {embedded: true, systemId: "abc", welcomeDialogDismissed: false};
    responses.fetchWifiStatus = {state: "not_connected", details: {}};
    responses.fetchRobotInformation = {manufacturer: "Dreame", modelName: "L10S Ultra"};
    responses.fetchValetudoVersionInformation = {release: "2026.10.0", commit: "abc"};
};

const networkButtons = (): string[] => {
    const list = screen.getByRole("list", {name: "Wi-Fi networks"});

    return within(list).getAllByRole("button").map(button => button.textContent ?? "");
};

describe("ProvisioningPage", () => {
    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
        unlisted.mode = "fail";
    });

    it("shows what robot this is", async () => {
        setUp([]);
        renderApp("/");

        expect(await screen.findByText("2026.10.0")).toBeInTheDocument();
        expect(screen.getByText("Dreame")).toBeInTheDocument();
        expect(screen.getByText("L10S Ultra")).toBeInTheDocument();
        expect(screen.getByText("Valetudo")).toBeInTheDocument();
        expect(screen.getByText("Manufacturer")).toBeInTheDocument();
        expect(screen.getByText("Model")).toBeInTheDocument();
    });

    it("says so when the robot information is missing", async () => {
        setUp([]);
        delete responses.fetchRobotInformation;
        renderApp("/");

        expect(await screen.findByText("No robot information")).toBeInTheDocument();
    });

    it("lists scanned networks once per name, strongest first, five at a time", async () => {
        const user = userEvent.setup();
        setUp([Capability.WifiScan]);
        responses.fetchWifiScan = [
            network("Weak", -90),
            network("Strong", -40),
            network(undefined, -30),
            network("Strong", -41),
            network("Unknown"),
            network("B", -70),
            network("C", -60),
            network("D", -80),
        ];
        renderApp("/");

        await screen.findByText("Weak");
        expect(networkButtons()).toEqual([
            "Strong-41 dBm",
            "C-60 dBm",
            "B-70 dBm",
            "D-80 dBm",
            "Weak-90 dBm",
            "See more results",
        ]);

        await user.click(screen.getByRole("button", {name: "See more results"}));
        expect(networkButtons()).toEqual([
            "Strong-41 dBm",
            "C-60 dBm",
            "B-70 dBm",
            "D-80 dBm",
            "Weak-90 dBm",
            "Unknownunknown dBm",
        ]);
    });

    it("explains an empty scan and scans again on request", async () => {
        const user = userEvent.setup();
        setUp([Capability.WifiScan]);
        responses.fetchWifiScan = [];
        renderApp("/");

        expect(await screen.findByText("No Wi-Fi networks found or background network scan still active")).toBeInTheDocument();
        const scan = await screen.findByRole("button", {name: "Press to scan for Wi-Fi networks"});
        responses.fetchWifiScan = [network("Home", -50)];
        await user.click(scan);

        expect(await screen.findByRole("button", {name: /^Home/})).toBeInTheDocument();
        expect(client.fetchWifiScan).toHaveBeenCalledTimes(2);
    });

    it("offers no scan without the Wi-Fi scan capability", async () => {
        setUp([]);
        renderApp("/");

        expect(await screen.findByLabelText("SSID/Wi-Fi name")).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Press to scan for Wi-Fi networks"})).not.toBeInTheDocument();
        expect(client.fetchWifiScan).not.toHaveBeenCalled();
    });

    it("sends the classic Wi-Fi configuration and tells what happens next", async () => {
        const user = userEvent.setup();
        setUp([Capability.WifiScan]);
        responses.fetchWifiScan = [network("Home", -50)];
        responses.sendWifiConfiguration = undefined;
        renderApp("/");

        const apply = await screen.findByRole("button", {name: "Apply"});
        expect(apply).toBeDisabled();

        await user.click(await screen.findByRole("button", {name: /^Home/}));
        expect(screen.getByLabelText("SSID/Wi-Fi name")).toHaveValue("Home");
        expect(apply).toBeDisabled();

        const password = screen.getByLabelText("PSK/Password");
        expect(password).toHaveAttribute("type", "password");
        await user.type(password, "secret pass");
        expect(apply).toBeEnabled();

        await user.click(apply);

        expect(vi.mocked(client.sendWifiConfiguration).mock.calls[0][0]).toEqual({
            ssid: "Home",
            credentials: {
                type: "wpa2_psk",
                typeSpecificSettings: {
                    password: "secret pass",
                },
            },
        });
        expect(await screen.findByRole("heading", {name: "Wi-Fi configuration is applying"})).toBeInTheDocument();
        expect(screen.getByText(/If you've entered your Wi-Fi credentials correctly, the robot should now join your network\./)).toBeInTheDocument();
        expect(screen.getByText(/You can now close this page\./)).toBeInTheDocument();
    });

    it("keeps the form when applying fails", async () => {
        const user = userEvent.setup();
        setUp([]);
        responses.sendWifiConfiguration = () => Promise.reject(new Error("nope"));
        renderApp("/");

        await user.type(await screen.findByLabelText("SSID/Wi-Fi name"), "Home");
        await user.type(screen.getByLabelText("PSK/Password"), "pw");
        await user.click(screen.getByRole("button", {name: "Apply"}));

        await waitFor(() => {
            expect(client.sendWifiConfiguration).toHaveBeenCalled();
        });
        await waitFor(() => {
            expect(screen.getByRole("button", {name: "Apply"})).toBeEnabled();
        });
        expect(screen.queryByRole("heading", {name: "Wi-Fi configuration is applying"})).not.toBeInTheDocument();
    });
});
