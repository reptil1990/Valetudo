import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { ThemeProvider } from "../../shell/ThemeProvider";
import MorePage from "../MorePage";

const renderMore = (capabilities: Capability[]): void => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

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

describe("MorePage", () => {
    it.each([
        Capability.MapSegmentEdit,
        Capability.MapSegmentRename,
        Capability.CombinedVirtualRestrictions,
        Capability.MapAnnotations,
    ])("links to the in-app map editor when %s is supported", capability => {
        renderMore([capability]);

        expect(screen.getByRole("link", {name: "Edit map"})).toHaveAttribute("href", "/map/edit");
    });

    it("has no map editor entry without an edit capability", () => {
        renderMore([Capability.PersistentMapControl]);

        expect(screen.queryByRole("link", {name: "Edit map"})).not.toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Map"})).toBeInTheDocument();
    });
});
