import * as client from "@api/client";
import { Capability, ValetudoInformation, WifiStatus } from "@api/types";
import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, resetResponses, responses, unlisted } from "./appHarness";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiStub");

    return mockClient(await importOriginal());
});

vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const HINT = "Please join the robot to your Wi-Fi network to start using Valetudo";

const information = (embedded: boolean): ValetudoInformation => {
    return {embedded: embedded, systemId: "abc", welcomeDialogDismissed: true};
};

const wifi = (state: WifiStatus["state"]): WifiStatus => {
    return {state: state, details: {}};
};

const setUp = (capabilities: Capability[], embedded: boolean, state: WifiStatus["state"]): void => {
    responses.fetchCapabilities = capabilities;
    responses.fetchValetudoInformation = information(embedded);
    responses.fetchWifiStatus = wifi(state);
    responses.fetchRobotInformation = {manufacturer: "Dreame", modelName: "L10S Ultra"};
    responses.fetchValetudoVersionInformation = {release: "2026.10.0", commit: "abc"};
    responses.fetchWifiScan = [];
    responses.fetchValetudoEvents = [];
};

describe("Provisioning", () => {
    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
    });

    it("shows only the provisioning page when the embedded robot has no Wi-Fi connection", async () => {
        setUp([Capability.WifiConfiguration], true, "not_connected");
        renderApp("/");

        expect(await screen.findByText(HINT)).toBeInTheDocument();
        expect(screen.getByRole("heading", {level: 1, name: "Valetudo"})).toBeInTheDocument();
        expect(screen.queryByText("Home dashboard")).not.toBeInTheDocument();
        expect(screen.queryByRole("navigation", {name: "Main"})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /^Events/})).not.toBeInTheDocument();
        expect(client.fetchValetudoEvents).not.toHaveBeenCalled();
    });

    it.each([
        ["without the Wi-Fi configuration capability", [], true, "not_connected"],
        ["when Valetudo is not embedded", [Capability.WifiConfiguration], false, "not_connected"],
        ["when the robot is connected", [Capability.WifiConfiguration], true, "connected"],
        ["when the Wi-Fi state is unknown", [Capability.WifiConfiguration], true, "unknown"],
    ] as Array<[string, Capability[], boolean, WifiStatus["state"]]>)("shows the app %s", async (_name, capabilities, embedded, state) => {
        setUp(capabilities, embedded, state);
        renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
        expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    });

    it("does not ask for the Wi-Fi state unless the robot can be provisioned", async () => {
        setUp([Capability.WifiConfiguration], false, "not_connected");
        renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        expect(client.fetchValetudoInformation).toHaveBeenCalled();
        expect(client.fetchWifiStatus).not.toHaveBeenCalled();
    });

    it("stays in the app once the robot was connected, like the classic UI", async () => {
        setUp([Capability.WifiConfiguration], true, "connected");
        const queryClient = renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();

        act(() => {
            queryClient.setQueryData(["wifi_status"], wifi("not_connected"));
        });

        expect(screen.getByText("Home dashboard")).toBeInTheDocument();
        expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    });

    it("works when every other request of a robot in AP mode fails", async () => {
        setUp([Capability.WifiConfiguration, Capability.WifiScan], true, "not_connected");
        delete responses.fetchValetudoEvents;
        responses.fetchWifiScan = [{bssid: "aa", details: {ssid: "Home", signal: -60}}];
        unlisted.mode = "fail";
        renderApp("/rooms");

        expect(await screen.findByText(HINT)).toBeInTheDocument();
        expect(await screen.findByText("L10S Ultra")).toBeInTheDocument();
        expect(await screen.findByRole("button", {name: /Home/})).toBeInTheDocument();
        expect(screen.getByLabelText("SSID/Wi-Fi name")).toBeInTheDocument();

        const allowed = [
            "fetchCapabilities",
            "fetchValetudoInformation",
            "fetchWifiStatus",
            "fetchRobotInformation",
            "fetchValetudoVersionInformation",
            "fetchWifiScan",
        ];
        const called = Object.entries(client)
            .filter(([, fn]) => vi.isMockFunction(fn) && fn.mock.calls.length > 0)
            .map(([name]) => name);

        expect(called.filter(name => !allowed.includes(name))).toEqual([]);
    });
});
