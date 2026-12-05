import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCapabilities } from "@api/client";
import { CapabilitiesProvider } from "../CapabilitiesProvider";
import { NavRail } from "../NavRail";
import { TabBar } from "../TabBar";

vi.mock("@api/client", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/client")>(),
        fetchCapabilities: vi.fn(),
    };
});

const renderNav = (nav: React.ReactElement, capabilities: Capability[], path = "/"): void => {
    vi.mocked(fetchCapabilities).mockResolvedValue(capabilities);
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter initialEntries={[path]}>
                    {nav}
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
};

describe("TabBar", () => {
    beforeEach(() => {
        vi.mocked(fetchCapabilities).mockReset();
    });

    it("hides Rooms and Drive when their capabilities are unsupported", async () => {
        renderNav(<TabBar/>, [Capability.BasicControl]);

        expect(await screen.findByRole("link", {name: "Home"})).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "More"})).toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Rooms"})).not.toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Drive"})).not.toBeInTheDocument();
    });

    it("shows Rooms and Drive when supported", async () => {
        renderNav(<TabBar/>, [Capability.MapSegmentation, Capability.HighResolutionManualControl]);

        expect(await screen.findByRole("link", {name: "Rooms"})).toHaveAttribute("href", "/rooms");
        expect(screen.getByRole("link", {name: "Drive"})).toHaveAttribute("href", "/drive");
        expect(screen.queryByRole("link", {name: "Timers"})).not.toBeInTheDocument();
    });

    it("marks the active route's tab as the current page", async () => {
        renderNav(<TabBar/>, [Capability.MapSegmentation], "/rooms");

        expect(await screen.findByRole("link", {name: "Rooms"})).toHaveAttribute("aria-current", "page");
        expect(screen.getByRole("link", {name: "Home"})).not.toHaveAttribute("aria-current");
    });
});

describe("NavRail", () => {
    it("adds Timers and Consumables on desktop", async () => {
        renderNav(<NavRail/>, [Capability.ManualControl, Capability.ConsumableMonitoring], "/timers");

        expect(await screen.findByRole("link", {name: "Drive"})).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Timers"})).toHaveAttribute("aria-current", "page");
        expect(screen.getByRole("link", {name: "Consumables"})).toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Rooms"})).not.toBeInTheDocument();
    });
});
