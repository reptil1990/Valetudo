import "../../apiBase";
import { valetudoAPI } from "@api/client";
import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { ObstacleDetails, ObstacleSheet } from "../ObstacleSheet";

interface Fixture {
    capabilities?: Capability[];
    imagesEnabled?: boolean;
    obstacle?: ObstacleDetails | null;
    onClose?: () => void;
}

const renderSheet = (fixture: Fixture = {}): void => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? []);
    queryClient.setQueryData(["obstacle_image"], {enabled: fixture.imagesEnabled ?? true});
    queryClient.setQueryData(["obstacle_image_properties"], {dimensions: {width: 640, height: 480}});

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <ObstacleSheet
                    obstacle={fixture.obstacle === undefined ? {label: "Pedestal (75%)", id: "abc"} : fixture.obstacle}
                    onClose={fixture.onClose ?? vi.fn()}
                />
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
};

const sheet = (): HTMLElement => screen.getByRole("dialog", {name: "Obstacle"});

describe("ObstacleSheet", () => {
    it("is closed without an obstacle", () => {
        renderSheet({obstacle: null});

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("shows the label and confidence only when the robot has no obstacle images", () => {
        renderSheet();

        expect(within(sheet()).getByText("Pedestal")).toBeInTheDocument();
        expect(within(sheet()).getByText("75%")).toBeInTheDocument();
        expect(within(sheet()).queryByRole("img")).not.toBeInTheDocument();
    });

    it("shows a label without a confidence as it is", () => {
        renderSheet({obstacle: {label: "Sock"}});

        expect(within(sheet()).getByText("Sock")).toBeInTheDocument();
        expect(within(sheet()).queryByText("Confidence")).not.toBeInTheDocument();
    });

    it("names an obstacle without a label", () => {
        renderSheet({obstacle: {}});

        expect(within(sheet()).getByText("Unknown")).toBeInTheDocument();
    });

    it("loads the image relative to the API base URL, not the page", () => {
        renderSheet({capabilities: [Capability.ObstacleImages]});

        const image = within(sheet()).getByRole("img", {name: "Photo of the obstacle"});
        expect(valetudoAPI.defaults.baseURL).toBe("../api/v2");
        expect(image).toHaveAttribute("src", `${valetudoAPI.defaults.baseURL}/robot/capabilities/ObstacleImagesCapability/img/abc`);
        expect(within(sheet()).getByText("Pedestal")).toBeInTheDocument();
    });

    it("shows a placeholder until the image has loaded", () => {
        renderSheet({capabilities: [Capability.ObstacleImages]});

        expect(within(sheet()).getByTestId("obstacle-image")).toHaveAttribute("aria-busy", "true");

        fireEvent.load(within(sheet()).getByRole("img", {name: "Photo of the obstacle"}));
        expect(within(sheet()).getByTestId("obstacle-image")).toHaveAttribute("aria-busy", "false");
    });

    it("says so when the image cannot be loaded", () => {
        renderSheet({capabilities: [Capability.ObstacleImages]});

        fireEvent.error(within(sheet()).getByRole("img", {name: "Photo of the obstacle"}));

        expect(within(sheet()).getByText("Image not available")).toBeInTheDocument();
        expect(within(sheet()).queryByRole("img")).not.toBeInTheDocument();
    });

    it("shows no image while obstacle images are switched off", () => {
        renderSheet({capabilities: [Capability.ObstacleImages], imagesEnabled: false});

        expect(within(sheet()).getByText("Pedestal")).toBeInTheDocument();
        expect(within(sheet()).queryByRole("img")).not.toBeInTheDocument();
        expect(within(sheet()).queryByText("Image not available")).not.toBeInTheDocument();
    });

    it("shows no image for an obstacle without an id", () => {
        renderSheet({capabilities: [Capability.ObstacleImages], obstacle: {label: "Pedestal (75%)"}});

        expect(within(sheet()).queryByRole("img")).not.toBeInTheDocument();
    });

    it("closes", async () => {
        const onClose = vi.fn();
        renderSheet({onClose: onClose});

        await userEvent.click(within(sheet()).getByRole("button", {name: "Close"}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
