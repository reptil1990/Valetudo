import * as client from "@api/client";
import { Capability } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../robot/options/__tests__/apiMock";
import MapOptionsPage from "../MapOptionsPage";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../robot/options/__tests__/apiMock");
    const mocked = mockClient(await importOriginal());

    // No server-sent events in tests
    for (const name of Object.keys(mocked)) {
        if (name.startsWith("subscribeTo")) {
            mocked[name] = () => () => undefined;
        }
    }

    return mocked;
});

const ROBOT_MANAGED = [Capability.PersistentMapControl, Capability.MappingPass, Capability.MapReset];
const EDITING = [Capability.MapSegmentEdit, Capability.MapSegmentRename, Capability.CombinedVirtualRestrictions, Capability.MapAnnotations];

const row = (label: string): HTMLElement => {
    return screen.getByRole("group", {name: label});
};

const renderPage = async (capabilities: Capability[]): Promise<void> => {
    renderWithApi(<MapOptionsPage/>, capabilities);
    await screen.findByRole("heading", {name: "Map options", level: 1});
};

describe("MapOptionsPage", () => {
    beforeEach(() => {
        resetResponses();
        responses.fetchPersistentMapState = {enabled: true};
        responses.fetchDuststreamingConfiguration = {enabled: true};
        responses.fetchValetudoEvents = [];
        responses.fetchMap = {metaData: {}, layers: [], entities: []};
        responses.fetchValetudoInformation = {systemId: "SillyRobot"};
        vi.mocked(client.sendMapReset).mockClear();
        vi.mocked(client.sendStartMappingPass).mockClear();
        vi.mocked(client.sendPersistentMapEnabled).mockClear();
        vi.mocked(client.sendValetudoEventInteraction).mockClear();
        vi.mocked(client.fetchDuststreamingConfiguration).mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("shows every robot-managed feature and editing link the robot supports", async () => {
        await renderPage([...ROBOT_MANAGED, ...EDITING, Capability.Duststreaming]);

        expect(screen.getByRole("region", {name: "Robot-managed Map Features"})).toBeInTheDocument();
        expect(screen.getByText("These features are managed and provided by the robot's firmware")).toBeInTheDocument();
        expect(within(row("Persistent maps")).getByRole("switch", {name: "Persistent maps"})).toBeInTheDocument();
        expect(within(row("Persistent maps")).getByText("Store a persistent map")).toBeInTheDocument();
        expect(within(row("Mapping Pass")).getByText("Create a new map")).toBeInTheDocument();
        expect(within(row("Map Reset")).getByText("Delete the current map")).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Edit map"})).toHaveAttribute("href", "/map/edit");

        expect(screen.getByRole("region", {name: "Map Utilities"})).toBeInTheDocument();
        expect(screen.getByText("Do neat things with the map")).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Robot Coverage Map"})).toHaveAttribute("href", "/options/map/coverage");
        expect(screen.getByRole("link", {name: "Robot Coverage Map"})).toHaveAccessibleDescription("Check the robots coverage");
        expect(await screen.findByRole("link", {name: "Spectator Map"})).toHaveAttribute("href", "/options/map/spectator");
        expect(screen.getByRole("link", {name: "Spectator Map"})).toHaveAccessibleDescription("Watch it clean");
        expect(within(row("Export ValetudoMap")).getByText("Download a ValetudoMap data export to use with other tools")).toBeInTheDocument();
    });

    it.each([
        [Capability.PersistentMapControl, "Persistent maps"],
        [Capability.MappingPass, "Mapping Pass"],
        [Capability.MapReset, "Map Reset"],
    ])("shows only the robot-managed feature of %s", async (capability, label) => {
        await renderPage([capability]);

        for (const other of ["Persistent maps", "Mapping Pass", "Map Reset"]) {
            if (other === label) {
                expect(row(other)).toBeInTheDocument();
            } else {
                expect(screen.queryByRole("group", {name: other})).not.toBeInTheDocument();
            }
        }
        expect(screen.queryByRole("link", {name: "Edit map"})).not.toBeInTheDocument();
    });

    it.each(EDITING)("links to the map editor with %s", async capability => {
        await renderPage([capability]);

        expect(screen.getByRole("link", {name: "Edit map"})).toHaveAttribute("href", "/map/edit");
        expect(screen.queryByRole("group", {name: "Persistent maps"})).not.toBeInTheDocument();
    });

    it("always offers the coverage map and the export, but no robot-managed section without support", async () => {
        await renderPage([]);

        expect(screen.queryByRole("region", {name: "Robot-managed Map Features"})).not.toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Robot Coverage Map"})).toBeInTheDocument();
        expect(row("Export ValetudoMap")).toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Spectator Map"})).not.toBeInTheDocument();
        expect(client.fetchDuststreamingConfiguration).not.toHaveBeenCalled();
    });

    it("hides the spectator map while dust streaming is disabled", async () => {
        responses.fetchDuststreamingConfiguration = {enabled: false};
        await renderPage([Capability.Duststreaming]);

        await waitFor(() => {
            expect(client.fetchDuststreamingConfiguration).toHaveBeenCalled();
        });
        expect(screen.queryByRole("link", {name: "Spectator Map"})).not.toBeInTheDocument();
    });

    it("resets the map only after confirmation", async () => {
        await renderPage([Capability.MapReset]);

        await userEvent.click(within(row("Map Reset")).getByRole("button", {name: "Go"}));
        const dialog = screen.getByRole("dialog", {name: "Reset map?"});
        expect(dialog).toHaveTextContent("Do you really want to reset the map?");
        expect(client.sendMapReset).not.toHaveBeenCalled();

        await userEvent.click(within(dialog).getByRole("button", {name: "Cancel"}));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(client.sendMapReset).not.toHaveBeenCalled();

        await userEvent.click(within(row("Map Reset")).getByRole("button", {name: "Go"}));
        await userEvent.click(within(screen.getByRole("dialog", {name: "Reset map?"})).getByRole("button", {name: "Reset"}));

        await waitFor(() => {
            expect(client.sendMapReset).toHaveBeenCalledTimes(1);
        });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("starts a mapping pass only after confirmation", async () => {
        await renderPage([Capability.MappingPass]);

        await userEvent.click(within(row("Mapping Pass")).getByRole("button", {name: "Go"}));
        const dialog = screen.getByRole("dialog", {name: "Start mapping pass?"});
        expect(dialog).toHaveTextContent("Do you really want to start a mapping pass?");

        await userEvent.click(within(dialog).getByRole("button", {name: "Cancel"}));
        expect(client.sendStartMappingPass).not.toHaveBeenCalled();

        await userEvent.click(within(row("Mapping Pass")).getByRole("button", {name: "Go"}));
        await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Start"}));

        await waitFor(() => {
            expect(client.sendStartMappingPass).toHaveBeenCalledTimes(1);
        });
    });

    it("enables persistent maps right away", async () => {
        responses.fetchPersistentMapState = {enabled: false};
        await renderPage([Capability.PersistentMapControl]);

        const toggle = within(row("Persistent maps")).getByRole("switch");
        await waitFor(() => {
            expect(toggle).toBeEnabled();
        });
        expect(toggle).not.toBeChecked();

        await userEvent.click(toggle);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => {
            expect(client.sendPersistentMapEnabled).toHaveBeenCalledWith(true);
        });
    });

    it("disables persistent maps only after confirmation", async () => {
        await renderPage([Capability.PersistentMapControl]);

        const toggle = within(row("Persistent maps")).getByRole("switch");
        await waitFor(() => {
            expect(toggle).toBeChecked();
        });

        await userEvent.click(toggle);
        const dialog = screen.getByRole("dialog", {name: "Disable persistent maps?"});
        expect(dialog).toHaveTextContent("Do you really want to disable persistent maps?");
        expect(dialog).toHaveTextContent("This will delete the currently stored map.");
        expect(client.sendPersistentMapEnabled).not.toHaveBeenCalled();

        await userEvent.click(within(dialog).getByRole("button", {name: "Cancel"}));
        expect(client.sendPersistentMapEnabled).not.toHaveBeenCalled();
        expect(toggle).toBeChecked();

        await userEvent.click(toggle);
        await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Disable"}));

        await waitFor(() => {
            expect(client.sendPersistentMapEnabled).toHaveBeenCalledWith(false);
        });
    });

    it("asks about a pending map change and sends the answer", async () => {
        responses.fetchValetudoEvents = [
            {__class: "PendingMapChangeValetudoEvent", id: "pending_map_change", timestamp: "2026-12-06T10:00:00.000Z", processed: false},
            {__class: "DustBinFullValetudoEvent", id: "dustbin", timestamp: "2026-12-06T10:00:00.000Z", processed: false},
        ];
        await renderPage([]);

        const pending = await screen.findByRole("region", {name: "Pending map change"});
        expect(pending).toHaveTextContent("A map change is pending. Do you want to accept the new map?");

        await userEvent.click(within(pending).getByRole("button", {name: "Yes"}));

        await waitFor(() => {
            expect(client.sendValetudoEventInteraction).toHaveBeenCalledWith({
                id: "pending_map_change",
                interaction: {interaction: "yes"},
            });
        });
    });

    it("rejects a pending map change", async () => {
        responses.fetchValetudoEvents = [
            {__class: "PendingMapChangeValetudoEvent", id: "pending_map_change", timestamp: "2026-12-06T10:00:00.000Z", processed: false},
        ];
        await renderPage([]);

        await userEvent.click(within(await screen.findByRole("region", {name: "Pending map change"})).getByRole("button", {name: "No"}));

        await waitFor(() => {
            expect(client.sendValetudoEventInteraction).toHaveBeenCalledWith({
                id: "pending_map_change",
                interaction: {interaction: "no"},
            });
        });
    });

    it("does not ask about a processed map change", async () => {
        responses.fetchValetudoEvents = [
            {__class: "PendingMapChangeValetudoEvent", id: "pending_map_change", timestamp: "2026-12-06T10:00:00.000Z", processed: true},
        ];
        await renderPage([]);

        await waitFor(() => {
            expect(client.fetchValetudoEvents).toHaveBeenCalled();
        });
        expect(screen.queryByRole("region", {name: "Pending map change"})).not.toBeInTheDocument();
    });

    it("downloads the map as a ValetudoMap export named like the classic one", async () => {
        const createObjectURL = vi.fn(() => "blob:map");
        Object.defineProperty(URL, "createObjectURL", {value: createObjectURL, configurable: true});
        const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
            return undefined;
        });
        await renderPage([]);

        const go = within(row("Export ValetudoMap")).getByRole("button", {name: "Go"});
        await waitFor(() => {
            expect(go).toBeEnabled();
            expect(go).not.toHaveAttribute("aria-busy");
        });
        await userEvent.click(go);

        expect(click).toHaveBeenCalledTimes(1);
        const anchor = click.mock.instances[0] as unknown as HTMLAnchorElement;
        expect(anchor.download).toMatch(/^ValetudoMapExport-SillyRobot-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/);
        expect(anchor.href).toBe("blob:map");
        const blob = (createObjectURL.mock.calls[0] as unknown[])[0] as Blob;
        expect(blob.type).toBe("application/json");
        expect(JSON.parse(await blob.text())).toEqual({metaData: {}, layers: [], entities: []});
    });

    it("opens the help of each section", async () => {
        await renderPage([Capability.MapReset]);

        await userEvent.click(within(screen.getByRole("region", {name: "Robot-managed Map Features"})).getByRole("button", {name: "Help"}));
        expect(await screen.findByRole("dialog", {name: "Map Management"})).toBeInTheDocument();
        await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Close"}));

        await userEvent.click(within(screen.getByRole("region", {name: "Map Utilities"})).getByRole("button", {name: "Help"}));
        expect(await screen.findByRole("dialog", {name: "Map Utilities"})).toBeInTheDocument();
    });
});
