import * as client from "@api/client";
import { Capability, ValetudoInformation } from "@api/types";
import { act, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, resetResponses, responses } from "./appHarness";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiStub");

    return mockClient(await importOriginal());
});

const HINT = "Please join the robot to your Wi-Fi network to start using Valetudo";

const information = (embedded: boolean): ValetudoInformation => {
    return {embedded: embedded, systemId: "abc", welcomeDialogDismissed: true};
};

const calledClientFunctions = (): string[] => {
    return Object.entries(client)
        .filter(([, fn]) => vi.isMockFunction(fn) && fn.mock.calls.length > 0)
        .map(([name]) => name)
        .sort();
};

const expectSplash = (): void => {
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("img", {name: "Valetudo"})).toBeInTheDocument();
    expect(screen.queryByRole("navigation", {name: "Main"})).not.toBeInTheDocument();
    expect(screen.queryByRole("main")).not.toBeInTheDocument();
};

describe("Splash", () => {
    beforeAll(async () => {
        await import("../../provisioning/ProvisioningPage");
    }, 60_000);

    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
    });

    it("shows the splash and sends no dashboard request while the capabilities load", async () => {
        renderApp("/");

        await waitFor(() => expect(client.fetchCapabilities).toHaveBeenCalled());
        expectSplash();
        expect(calledClientFunctions()).toEqual(["fetchCapabilities"]);
    });

    it("shows the splash and sends no dashboard request until it is known whether the robot is provisioned", async () => {
        responses.fetchCapabilities = [Capability.WifiConfiguration, Capability.MapSegmentation];
        renderApp("/");

        await waitFor(() => expect(client.fetchValetudoInformation).toHaveBeenCalled());
        expectSplash();
        expect(calledClientFunctions()).toEqual(["fetchCapabilities", "fetchValetudoInformation"]);
    });

    it("shows the app once the robot turns out to be provisioned", async () => {
        let answer: (value: ValetudoInformation) => void = () => undefined;
        responses.fetchCapabilities = [Capability.WifiConfiguration];
        responses.fetchValetudoInformation = () => new Promise(resolve => {
            answer = resolve;
        });
        responses.fetchWifiStatus = {state: "connected", details: {}};
        responses.fetchValetudoEvents = [];
        renderApp("/");

        await waitFor(() => expect(client.fetchValetudoInformation).toHaveBeenCalled());
        expectSplash();

        await act(async () => {
            answer(information(true));
        });

        expect(await screen.findByRole("navigation", {name: "Main"})).toBeInTheDocument();
        expect(screen.queryByRole("status", {name: /Valetudo/})).not.toBeInTheDocument();
        expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    });

    it("shows the provisioning page instead when the robot is not provisioned", async () => {
        responses.fetchCapabilities = [Capability.WifiConfiguration];
        responses.fetchValetudoInformation = information(true);
        responses.fetchWifiStatus = {state: "not_connected", details: {}};
        renderApp("/");

        expect(await screen.findByText(HINT)).toBeInTheDocument();
        expect(screen.queryByRole("navigation", {name: "Main"})).not.toBeInTheDocument();
        expect(calledClientFunctions()).not.toContain("fetchValetudoEvents");
    });

    it("falls back to the app when the decision cannot be made, like the classic UI", async () => {
        responses.fetchCapabilities = [Capability.WifiConfiguration];
        responses.fetchValetudoInformation = () => Promise.reject(new Error("offline"));
        responses.fetchValetudoEvents = [];
        renderApp("/");

        expect(await screen.findByRole("navigation", {name: "Main"})).toBeInTheDocument();
        expect(client.fetchWifiStatus).not.toHaveBeenCalled();
    });
});
