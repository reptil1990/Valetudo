import { Capability } from "@api/types";
import { QueryClient } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCapabilities } from "@api/client";
import App from "../../App";
import { mockMatchMedia } from "../../test/matchMedia";
import { ErrorBoundary } from "../ErrorBoundary";

// The pages only have to show up here: their requests never settle and no event stream is opened
vi.mock("@api/client", async importOriginal => {
    const original = await importOriginal<Record<string, unknown>>();

    return Object.fromEntries(Object.entries(original).map(([name, value]) => {
        if (typeof value !== "function" || !/^(fetch|send|update|delete|subscribe)/.test(name)) {
            return [name, value];
        }

        return [name, vi.fn(name.startsWith("subscribe") ? () => () => undefined : () => new Promise(() => undefined))];
    }));
});

// The dashboard has its own tests; here it only has to show that the home route rendered
vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const renderApp = (path: string): void => {
    window.location.hash = `#${path}`;
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    render(<App queryClient={queryClient}/>);
};

describe("AppShell", () => {
    beforeEach(() => {
        vi.mocked(fetchCapabilities).mockReset();
        vi.mocked(fetchCapabilities).mockResolvedValue([Capability.MapSegmentation]);
    });

    it("still renders navigation and an error tile when capabilities fail to load", async () => {
        vi.mocked(fetchCapabilities).mockRejectedValue(new Error("offline"));
        renderApp("/");

        expect(await screen.findByText("Couldn't load")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Retry"})).toBeInTheDocument();

        const nav = screen.getByRole("navigation", {name: "Main"});
        expect(within(nav).getByRole("link", {name: "Home"})).toBeInTheDocument();
        expect(within(nav).getByRole("link", {name: "More"})).toBeInTheDocument();
    });

    it("leaves desktop destinations out of the phone tab bar", async () => {
        renderApp("/");
        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Timers"})).not.toBeInTheDocument();
    });

    it("shows the rail with desktop destinations at 750 px and up", async () => {
        mockMatchMedia({"(min-width: 750px)": true});
        renderApp("/");

        const nav = screen.getByRole("navigation", {name: "Main"});
        expect(await within(nav).findByRole("link", {name: "Rooms"})).toBeInTheDocument();
        expect(within(nav).getByRole("link", {name: "Timers"})).toBeInTheDocument();
    });

    it.each([
        ["/timers", "Timers", "/valetudo/timers"],
        ["/updater", "Updater", "/valetudo/updater"],
        ["/log", "Log", "/valetudo/log"],
        ["/system", "System information", "/valetudo/system_information"],
        ["/options/valetudo", "Valetudo options", "/options/valetudo"],
        ["/help", "General help", "/valetudo/help"],
        ["/about", "About Valetudo", "/valetudo/about"],
        ["/options/connectivity", "Connectivity options", "/options/connectivity"],
        ["/options/connectivity/wifi", "Wi-Fi connectivity", "/options/connectivity/wifi"],
        ["/options/connectivity/mqtt", "MQTT connectivity", "/options/connectivity/mqtt"],
        ["/options/connectivity/ntp", "NTP connectivity", "/options/connectivity/ntp"],
        ["/options/connectivity/networkadvertisement", "Network advertisement", "/options/connectivity/networkadvertisement"],
        ["/options/connectivity/auth", "Auth settings", "/options/connectivity/auth"],
        ["/options/map", "Map options", "/options/map_management"],
        ["/options/map/coverage", "Robot coverage map", "/options/map_management/robot_coverage"],
        ["/options/map/spectator", "Spectator map", "/options/map_management/spectator"],
    ])("renders the %s placeholder inside the shell with a link to the classic page", async (path, title, classicPath) => {
        renderApp(path);

        expect(await screen.findByRole("heading", {name: title, level: 1})).toBeInTheDocument();
        expect(screen.getByText("Coming soon")).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Open in classic UI"})).toHaveAttribute("href", `../#${classicPath}`);
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
    });

    it("renders the provisioning placeholder without the shell navigation", async () => {
        renderApp("/provisioning");

        expect(await screen.findByRole("heading", {name: "Provisioning", level: 1})).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Open in classic UI"})).toHaveAttribute("href", "../#/");
        expect(screen.queryByRole("navigation", {name: "Main"})).not.toBeInTheDocument();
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
    ])("renders the %s page inside the shell", async (path, title) => {
        vi.mocked(fetchCapabilities).mockResolvedValue(Object.values(Capability));
        renderApp(path);

        expect(await screen.findByRole("heading", {name: title, level: 1})).toBeInTheDocument();
        expect(screen.getByRole("navigation", {name: "Main"})).toBeInTheDocument();
        expect(screen.queryByText("Coming soon")).not.toBeInTheDocument();
    });

    it("offers in-app destinations, the theme setting and the way back on the More page", async () => {
        const user = userEvent.setup();
        renderApp("/more");

        expect(await screen.findByRole("link", {name: "Timers"})).toHaveAttribute("href", "#/timers");
        expect(screen.getByRole("link", {name: "Connectivity"})).toHaveAttribute("href", "#/options/connectivity");
        expect(screen.queryByRole("link", {name: "Consumables"})).not.toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Back to classic UI"})).toHaveAttribute("href", "../");

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        expect(window.localStorage.getItem("palette-mode")).toBe(JSON.stringify("dark"));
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
