import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTotalStatisticsQuery } from "@api/hooks";
import { Capability, ValetudoDataPoint } from "@api/types";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import StatisticsPage from "../../StatisticsPage";
// Loaded up front so the page's on-demand import resolves at once
import "../Statistics";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useTotalStatisticsQuery: vi.fn(),
    };
});

// Deliberately not in display order
const STATISTICS: ValetudoDataPoint[] = [
    {timestamp: "2026-12-06T10:00:00.000Z", type: "count", value: 3},
    {timestamp: "2026-12-06T10:00:00.000Z", type: "area", value: 123_456_789},
    {timestamp: "2026-12-06T10:00:00.000Z", type: "time", value: 4000},
];

const refetch = vi.fn();

const renderPage = async (
    capabilities: Capability[] = [Capability.TotalStatistics],
    result: { data?: ValetudoDataPoint[], isPending?: boolean, isError?: boolean } = {data: STATISTICS}
): Promise<void> => {
    vi.mocked(useTotalStatisticsQuery).mockReturnValue({
        data: result.data,
        isPending: result.isPending ?? false,
        isError: result.isError ?? false,
        refetch: refetch,
    } as never);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

    // The page loads its content on demand; awaiting act lets it resolve
    await act(async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <CapabilitiesProvider>
                    <MemoryRouter initialEntries={["/statistics"]}>
                        <StatisticsPage/>
                    </MemoryRouter>
                </CapabilitiesProvider>
            </QueryClientProvider>
        );
    });
};

describe("StatisticsPage", () => {
    beforeEach(() => {
        refetch.mockReset();
    });

    it("shows the totals as tiles in the classic order and format", async () => {
        await renderPage();

        expect(screen.getByRole("heading", {name: "Statistics", level: 1})).toBeInTheDocument();

        const totals = screen.getAllByRole("region", {name: /^Total /});
        expect(totals.map(t => t.getAttribute("aria-label") ?? within(t).getAllByRole("heading")[0].textContent)).toEqual([
            "Total Time",
            "Total Area",
            "Total Count",
        ]);
        expect(within(totals[0]).getByText("01h 06m 40s")).toBeInTheDocument();
        expect(within(totals[1]).getByText("12345.68 m²")).toBeInTheDocument();
        expect(within(totals[2]).getByText("3")).toBeInTheDocument();
    });

    it("shows the most recent achievement of each total", async () => {
        await renderPage();

        const time = screen.getByRole("region", {name: "Total Time"});
        expect(within(time).getByText("An hour")).toBeInTheDocument();
        expect(within(time).getByText("More than an entire hour of continuous cleaning")).toBeInTheDocument();

        const area = screen.getByRole("region", {name: "Total Area"});
        expect(within(area).getByText("bcc")).toBeInTheDocument();

        const count = screen.getByRole("region", {name: "Total Count"});
        expect(within(count).getByText("No achievement yet")).toBeInTheDocument();
    });

    it("lists the achievements of each total as earned and unearned badges, smallest first", async () => {
        await renderPage();

        const area = screen.getByRole("region", {name: "Area Achievements"});
        const badges = within(area).getAllByRole("listitem");
        expect(badges).toHaveLength(10);
        expect(within(badges[0]).getByText("Metric")).toBeInTheDocument();
        expect(within(badges[0]).getByText("001.00 m²")).toBeInTheDocument();
        expect(within(area).getAllByText("Achieved at")).toHaveLength(4);
        expect(within(area).getAllByText("Not yet achieved")).toHaveLength(6);
        expect(within(area).queryByText("Saarland")).not.toBeInTheDocument();

        const count = screen.getByRole("region", {name: "Count Achievements"});
        expect(within(count).getAllByText("Not yet achieved")).toHaveLength(9);
        expect(within(count).queryByText("Achieved at")).not.toBeInTheDocument();
    });

    it("offers a retry when the statistics cannot be loaded", async () => {
        await renderPage([Capability.TotalStatistics], {isError: true});

        await userEvent.click(screen.getByRole("button", {name: "Retry"}));

        expect(refetch).toHaveBeenCalledTimes(1);
    });

    it("says so when the robot does not support total statistics", async () => {
        await renderPage([]);

        expect(screen.getByText("This robot does not support total statistics.")).toBeInTheDocument();
        expect(screen.queryByRole("region", {name: /^Total /})).not.toBeInTheDocument();
    });
});
