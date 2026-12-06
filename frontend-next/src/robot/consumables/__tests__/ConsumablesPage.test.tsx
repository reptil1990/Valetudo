import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    useConsumablePropertiesQuery,
    useConsumableResetMutation,
    useConsumableStateQuery,
} from "@api/hooks";
import { Capability, ConsumableMeta, ConsumableState } from "@api/types";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import ConsumablesPage from "../../ConsumablesPage";
// Loaded up front so the page's on-demand import resolves at once
import "../ConsumableList";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useConsumablePropertiesQuery: vi.fn(),
        useConsumableResetMutation: vi.fn(),
        useConsumableStateQuery: vi.fn(),
    };
});

const MAIN_BRUSH: ConsumableMeta = {type: "brush", subType: "main", unit: "minutes", maxValue: 18000};
const FILTER: ConsumableMeta = {type: "filter", subType: "main", unit: "minutes"};
const MOP: ConsumableMeta = {type: "mop", subType: "all", unit: "percent"};
const SENSOR: ConsumableMeta = {type: "cleaning", subType: "sensor", unit: "minutes", maxValue: 1800};

const STATES: ConsumableState[] = [
    {type: "brush", subType: "main", remaining: {value: 1565, unit: "minutes"}},
    {type: "filter", subType: "main", remaining: {value: 90, unit: "minutes"}},
    {type: "mop", subType: "all", remaining: {value: 64, unit: "percent"}},
    {type: "cleaning", subType: "sensor", remaining: {value: 0, unit: "minutes"}},
];

const mutate = vi.fn();

const renderPage = async (capabilities: Capability[] = [Capability.ConsumableMonitoring]): Promise<void> => {
    vi.mocked(useConsumablePropertiesQuery).mockReturnValue({
        data: {availableConsumables: [MAIN_BRUSH, FILTER, MOP, SENSOR]},
        isPending: false,
        isError: false,
        refetch: vi.fn(),
    } as never);
    vi.mocked(useConsumableStateQuery).mockReturnValue({
        data: STATES,
        isPending: false,
        isError: false,
        refetch: vi.fn(),
    } as never);
    vi.mocked(useConsumableResetMutation).mockReturnValue({mutate: mutate, isPending: false} as never);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

    // The page loads its content on demand; awaiting act lets it resolve
    await act(async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <CapabilitiesProvider>
                    <MemoryRouter initialEntries={["/consumables"]}>
                        <ConsumablesPage/>
                    </MemoryRouter>
                </CapabilitiesProvider>
            </QueryClientProvider>
        );
    });
};

const tile = (name: string): HTMLElement => {
    return screen.getByRole("region", {name: name});
};

describe("ConsumablesPage", () => {
    beforeEach(() => {
        mutate.mockReset();
    });

    it("shows one tile per consumable with the remaining value formatted as the classic page does", async () => {
        await renderPage();

        expect(screen.getByRole("heading", {name: "Consumables", level: 1})).toBeInTheDocument();
        expect(within(tile("Main Brush")).getByText("Remaining: 1d 02h 05m")).toBeInTheDocument();
        expect(within(tile("Main Filter")).getByText("Remaining: 0d 01h 30m")).toBeInTheDocument();
        expect(within(tile("Mop")).getByText("Remaining: 64 %")).toBeInTheDocument();
        expect(within(tile("Sensor Cleaning")).getByText("Depleted")).toBeInTheDocument();
    });

    it("shows a progress bar where the share remaining is known", async () => {
        await renderPage();

        expect(within(tile("Main Brush")).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "9");
        expect(within(tile("Mop")).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "64");
        expect(within(tile("Sensor Cleaning")).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
        // Minutes without a maximum have no known share
        expect(within(tile("Main Filter")).queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("resets a consumable only after confirmation, with the classic payload", async () => {
        await renderPage();

        await userEvent.click(within(tile("Main Brush")).getByRole("button", {name: "Reset"}));

        const sheet = screen.getByRole("dialog", {name: "Reset consumable?"});
        expect(within(sheet).getByText("Do you really want to reset the Main Brush consumable?")).toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();

        await userEvent.click(within(sheet).getByRole("button", {name: "Cancel"}));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();

        await userEvent.click(within(tile("Main Brush")).getByRole("button", {name: "Reset"}));
        await userEvent.click(within(screen.getByRole("dialog", {name: "Reset consumable?"})).getByRole("button", {name: "Reset"}));

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate).toHaveBeenCalledWith(MAIN_BRUSH);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("offers the classic help text", async () => {
        await renderPage();

        await userEvent.click(screen.getByRole("button", {name: "Help"}));

        const sheet = await screen.findByRole("dialog", {name: "Consumables"});
        expect(within(sheet).getByText("operating hours left")).toBeInTheDocument();
        expect(within(sheet).getByRole("heading", {name: "Brushes"})).toBeInTheDocument();
    });

    it("says so when the robot does not monitor consumables", async () => {
        await renderPage([]);

        expect(screen.getByText("This robot does not support consumable monitoring.")).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Reset"})).not.toBeInTheDocument();
    });
});
