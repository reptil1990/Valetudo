import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { ThemeProvider } from "../../shell/ThemeProvider";
import MorePage from "../MorePage";

const renderMore = (capabilities: Capability[], duststreamingEnabled = false): void => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);
    queryClient.setQueryData(["duststreaming_configuration"], {enabled: duststreamingEnabled});

    render(
        <QueryClientProvider client={queryClient}>
            <ThemeProvider>
                <CapabilitiesProvider>
                    <MemoryRouter>
                        <MorePage/>
                    </MemoryRouter>
                </CapabilitiesProvider>
            </ThemeProvider>
        </QueryClientProvider>
    );
};

const section = (title: string): HTMLElement => {
    return screen.getByRole("region", {name: title});
};

describe("MorePage", () => {
    it("groups the destinations into Robot, Map, Options and Valetudo", () => {
        renderMore(Object.values(Capability), true);

        for (const title of ["Robot", "Map", "Options", "Valetudo"]) {
            expect(section(title)).toBeInTheDocument();
        }
    });

    it("links to the new robot pages in this UI", () => {
        renderMore(Object.values(Capability), true);

        const robot = section("Robot");
        expect(within(robot).getByRole("link", {name: "Consumables"})).toHaveAttribute("href", "/consumables");
        expect(within(robot).getByRole("link", {name: "Drive"})).toHaveAttribute("href", "/drive");
        expect(within(robot).getByRole("link", {name: "Statistics"})).toHaveAttribute("href", "/statistics");
        expect(within(robot).getByRole("link", {name: "Camera"})).toHaveAttribute("href", "/camera");

        const options = section("Options");
        expect(within(options).getByRole("link", {name: "Robot"})).toHaveAttribute("href", "/options/robot");
        expect(within(options).getByRole("link", {name: "System options"})).toHaveAttribute("href", "/options/robot/system");
        expect(within(options).getByRole("link", {name: "Quirks"})).toHaveAttribute("href", "/options/robot/quirks");
    });

    it("links to every Valetudo page in this UI, without capabilities", () => {
        renderMore([]);

        const options = section("Options");
        expect(within(options).getByRole("link", {name: "Connectivity"})).toHaveAttribute("href", "/options/connectivity");
        expect(within(options).getByRole("link", {name: "Valetudo"})).toHaveAttribute("href", "/options/valetudo");

        const valetudo = section("Valetudo");
        expect(within(valetudo).getAllByRole("link").map(link => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Timers", "/timers"],
            ["Log", "/log"],
            ["Updater", "/updater"],
            ["System Information", "/system"],
            ["General Help", "/help"],
            ["About Valetudo", "/about"],
            ["Open classic UI", "../classic/"],
        ]);
    });

    it("leaves for the classic UI only through Open classic UI", () => {
        renderMore(Object.values(Capability), true);

        const classicLinks = screen.getAllByRole("link").filter(link => link.getAttribute("href")?.startsWith("../"));
        expect(classicLinks.map(link => link.textContent)).toEqual(["Open classic UI", "Swagger UI"]);
    });

    it("does not offer the analytics page", () => {
        renderMore(Object.values(Capability), true);

        expect(screen.queryByRole("link", {name: /analytics/i})).not.toBeInTheDocument();
    });

    it("hides entries and groups whose capabilities are unsupported", () => {
        renderMore([]);

        for (const name of ["Consumables", "Drive", "Statistics", "Camera", "System options", "Quirks", "Edit map", "Map options"]) {
            expect(screen.queryByRole("link", {name: name})).not.toBeInTheDocument();
        }
        expect(screen.queryByRole("region", {name: "Robot"})).not.toBeInTheDocument();
        expect(screen.queryByRole("region", {name: "Map"})).not.toBeInTheDocument();
        expect(within(section("Options")).getByRole("link", {name: "Robot"})).toHaveAttribute("href", "/options/robot");
    });

    it.each([
        [Capability.ManualControl, "Drive"],
        [Capability.HighResolutionManualControl, "Drive"],
        [Capability.ConsumableMonitoring, "Consumables"],
        [Capability.TotalStatistics, "Statistics"],
        [Capability.SpeakerVolumeControl, "System options"],
        [Capability.SpeakerTest, "System options"],
        [Capability.VoicePackManagement, "System options"],
        [Capability.DoNotDisturb, "System options"],
        [Capability.Quirks, "Quirks"],
    ])("offers the entry when %s is supported", (capability, name) => {
        renderMore([capability]);

        expect(screen.getByRole("link", {name: name})).toBeInTheDocument();
    });

    it("lists the camera only while dust streaming is switched on", () => {
        renderMore([Capability.Duststreaming], false);

        expect(screen.queryByRole("link", {name: "Camera"})).not.toBeInTheDocument();
    });

    it.each([
        Capability.MapSegmentEdit,
        Capability.MapSegmentRename,
        Capability.CombinedVirtualRestrictions,
        Capability.MapAnnotations,
    ])("links to the in-app map editor when %s is supported", capability => {
        renderMore([capability]);

        expect(within(section("Map")).getByRole("link", {name: "Edit map"})).toHaveAttribute("href", "/map/edit");
    });

    it("has no map editor entry without an edit capability", () => {
        renderMore([Capability.PersistentMapControl]);

        expect(screen.queryByRole("link", {name: "Edit map"})).not.toBeInTheDocument();
        expect(within(section("Map")).getByRole("link", {name: "Map options"})).toHaveAttribute("href", "/options/map");
    });

    it.each([
        Capability.PersistentMapControl,
        Capability.MappingPass,
        Capability.MapReset,
        Capability.MapSegmentEdit,
        Capability.MapSegmentRename,
        Capability.CombinedVirtualRestrictions,
        Capability.MapAnnotations,
    ])("offers the map options when %s is supported", capability => {
        renderMore([capability]);

        expect(within(section("Map")).getByRole("link", {name: "Map options"})).toHaveAttribute("href", "/options/map");
    });
});
