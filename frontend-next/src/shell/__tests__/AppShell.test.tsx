import * as client from "@api/client";
import { Capability } from "@api/types";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mockMatchMedia } from "../../test/matchMedia";
import { ErrorBoundary } from "../ErrorBoundary";
import { renderApp, resetResponses, responses } from "./appHarness";

// Requests not answered below never settle, so every page only has to show up
vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiStub");

    return mockClient(await importOriginal());
});

// The dashboard has its own tests; here it only has to show that the home route rendered
vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const allCapabilities = Object.values(Capability);

const setUp = (capabilities: Capability[] = allCapabilities): void => {
    responses.fetchCapabilities = capabilities;
    responses.fetchValetudoInformation = {embedded: false, systemId: "abc", welcomeDialogDismissed: true};
    responses.fetchValetudoEvents = [];
    responses.fetchDuststreamingConfiguration = {enabled: true};
};

describe("AppShell", () => {
    // The route chunks load before the tests, so a busy machine cannot make a lazy page miss the query timeout
    beforeAll(async () => {
        await Promise.all([
            import("../../map/LiveMapPage"),
            import("../../map/EditMapPage"),
            import("../../robot/RoomsPage"),
            import("../../robot/drive/DriveScreen"),
            import("../../robot/camera/CameraScreen"),
            import("../../robot/ConsumablesPage"),
            import("../../robot/StatisticsPage"),
            import("../../robot/options/RobotOptions"),
            import("../../robot/options/SystemOptions"),
            import("../../robot/options/Quirks"),
            import("../../valetudo/TimersPage"),
            import("../../valetudo/UpdaterPage"),
            import("../../valetudo/LogPage"),
            import("../../valetudo/SystemInformationPage"),
            import("../../valetudo/ValetudoOptionsPage"),
            import("../../valetudo/HelpPage"),
            import("../../valetudo/AboutPage"),
            import("../../connectivity/ConnectivityPage"),
            import("../../connectivity/WifiPage"),
            import("../../connectivity/MqttPage"),
            import("../../connectivity/NtpPage"),
            import("../../connectivity/NetworkAdvertisementPage"),
            import("../../connectivity/AuthPage"),
            import("../../mapoptions/MapOptionsPage"),
            import("../../mapoptions/RobotCoveragePage"),
            import("../../mapoptions/SpectatorMapPage"),
            import("../../provisioning/ProvisioningPage"),
            import("../../pages/MorePage"),
        ]);
    }, 60_000);

    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
        setUp();
    });

    it("still renders navigation and an error tile when capabilities fail to load", async () => {
        responses.fetchCapabilities = () => Promise.reject(new Error("offline"));
        renderApp("/");

        expect(await screen.findByText("Couldn't load")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Retry"})).toBeInTheDocument();

        const nav = screen.getByRole("navigation", {name: "Main"});
        expect(within(nav).getByRole("link", {name: "Home"})).toBeInTheDocument();
        expect(within(nav).getByRole("link", {name: "More"})).toBeInTheDocument();
    });

    it("leaves desktop destinations out of the phone tab bar", async () => {
        setUp([Capability.MapSegmentation]);
        renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Timers"})).not.toBeInTheDocument();
    });

    it("shows the rail with desktop destinations at 750 px and up", async () => {
        mockMatchMedia({"(min-width: 750px)": true});
        setUp([Capability.MapSegmentation]);
        renderApp("/");

        const nav = await screen.findByRole("navigation", {name: "Main"});
        expect(await within(nav).findByRole("link", {name: "Rooms"})).toBeInTheDocument();
        expect(within(nav).getByRole("link", {name: "Timers"})).toBeInTheDocument();
    });

    it("renders the dashboard at / inside the shell", async () => {
        renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
    });

    it.each([
        ["/rooms", "Rooms"],
        ["/drive", "Drive"],
        ["/camera", "Camera"],
        ["/consumables", "Consumables"],
        ["/statistics", "Statistics"],
        ["/options/robot", "Robot options"],
        ["/options/robot/system", "System options"],
        ["/options/robot/quirks", "Quirks"],
        ["/options/valetudo", "Valetudo options"],
        ["/options/connectivity", "Connectivity options"],
        ["/options/connectivity/wifi", "Wi-Fi connectivity"],
        ["/options/connectivity/mqtt", "MQTT connectivity"],
        ["/options/connectivity/ntp", "NTP connectivity"],
        ["/options/connectivity/networkadvertisement", "Network advertisement"],
        ["/options/connectivity/auth", "Auth settings"],
        ["/options/map", "Map options"],
        ["/options/map/coverage", "Robot coverage map"],
        ["/options/map/spectator", "Spectator map"],
        ["/timers", "Timers"],
        ["/updater", "Updater"],
        ["/log", "Log"],
        ["/system", "System information"],
        ["/help", "General help"],
        ["/about", "About Valetudo"],
        ["/more", "More"],
        ["/map", "Map"],
    ])("renders the %s page inside the shell", async (path, title) => {
        renderApp(path);

        // The chunks are loaded already; some pages (e.g. the help text) still take a while to render on a busy machine
        expect(await screen.findByRole("heading", {name: title, level: 1}, {timeout: 5000})).toBeInTheDocument();
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
    });

    // Every robot can edit its mirror and window lines, so the editor always waits for the map
    it("renders the /map/edit page inside the shell", async () => {
        setUp([]);
        responses.fetchMap = null;
        responses.fetchStateAttributes = [];
        renderApp("/map/edit");

        expect(await screen.findByText("No map data")).toBeInTheDocument();
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
    });

    it("renders the provisioning page without the shell navigation", async () => {
        responses.fetchRobotInformation = {manufacturer: "Dreame", modelName: "L10S Ultra"};
        responses.fetchValetudoVersionInformation = {release: "2026.10.0", commit: "abc"};
        renderApp("/provisioning");

        expect(await screen.findByRole("heading", {name: "Valetudo", level: 1})).toBeInTheDocument();
        expect(await screen.findByText("L10S Ultra")).toBeInTheDocument();
        expect(screen.queryByRole("navigation", {name: "Main"})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /^Events/})).not.toBeInTheDocument();
        expect(client.fetchValetudoEvents).not.toHaveBeenCalled();
    });

    it("offers in-app destinations, the theme setting and the way back on the More page", async () => {
        const user = userEvent.setup();
        setUp([Capability.MapSegmentation]);
        renderApp("/more");

        expect(await screen.findByRole("link", {name: "Timers"})).toHaveAttribute("href", "#/timers");
        expect(screen.getByRole("link", {name: "Connectivity"})).toHaveAttribute("href", "#/options/connectivity");
        expect(screen.queryByRole("link", {name: "Consumables"})).not.toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Open classic UI"})).toHaveAttribute("href", "../classic/");

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        expect(window.localStorage.getItem("valetudo-next-palette-mode")).toBe(JSON.stringify("dark"));
        expect(window.localStorage.getItem("palette-mode")).toBeNull();
        expect(screen.getByRole("button", {name: "Dark"})).toHaveAttribute("aria-pressed", "true");
    });
});

describe("ErrorBoundary", () => {
    it("renders a reload tile when a child throws", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const Broken = (): React.ReactElement => {
            throw new Error("boom");
        };

        render(
            <ErrorBoundary>
                <Broken/>
            </ErrorBoundary>
        );

        expect(screen.getByText("Something went wrong")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Reload"})).toBeInTheDocument();
        consoleError.mockRestore();
    });
});
