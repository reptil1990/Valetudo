import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRobotMapQuery } from "@api/hooks";
import type { RawMapData } from "@api/RawMapData";
import type { MapEngine } from "../../map/engine/MapEngine";
import RobotCoveragePage from "../RobotCoveragePage";
import { fakeMap, FakeEngine } from "./fakeMap";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useRobotMapQuery: vi.fn(),
    };
});

vi.mock("../../map/InteractiveMap", async () => {
    const react = await import("react");
    const {fakeMap: shared, asEngine: cast} = await import("./fakeMap");

    const FakeInteractiveMap = ({rawMap, onReady}: { rawMap: unknown, onReady?: (engine: MapEngine) => void }) => {
        react.useEffect(() => {
            onReady?.(cast(shared.engine));
        }, [onReady]);

        return <div data-testid="interactive-map" data-map={JSON.stringify(rawMap)}/>;
    };

    return {default: FakeInteractiveMap, InteractiveMap: FakeInteractiveMap};
});

const MAP = {metaData: {version: 2}, size: {x: 100, y: 100}, pixelSize: 5, layers: [], entities: []} as unknown as RawMapData;

const renderPage = async (result: { data?: unknown, isError?: boolean, refetch?: () => void }): Promise<void> => {
    vi.mocked(useRobotMapQuery).mockReturnValue({
        data: result.data,
        isPending: result.data === undefined && result.isError !== true,
        isError: result.isError ?? false,
        refetch: result.refetch ?? vi.fn(),
    } as never);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    await act(async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={["/options/map/coverage"]}>
                    <RobotCoveragePage/>
                </MemoryRouter>
            </QueryClientProvider>
        );
    });
};

describe("RobotCoveragePage", () => {
    beforeEach(() => {
        fakeMap.engine = new FakeEngine();
    });

    it("draws the paths with the classic thick coverage stroke and without room labels", async () => {
        await renderPage({data: MAP});

        expect(screen.getByRole("heading", {name: "Robot coverage map", level: 1})).toBeInTheDocument();
        expect(screen.getByTestId("interactive-map")).toHaveAttribute("data-map", JSON.stringify(MAP));
        expect(fakeMap.engine.content.at(-1)).toEqual({segmentLabels: false, coveragePathWidth: 5});
    });

    it("ignores taps on the map like the classic page", async () => {
        await renderPage({data: MAP});

        expect(fakeMap.engine.subscribed).toEqual([]);
    });

    it("explains the view in its help", async () => {
        await renderPage({data: MAP});

        await userEvent.click(screen.getByRole("button", {name: "Help"}));

        const dialog = await screen.findByRole("dialog", {name: "Robot Coverage Map"});
        expect(await within(dialog).findByText(/By rendering the path with a much thicker stroke/)).toBeInTheDocument();
    });

    it("shows a placeholder while the map loads", async () => {
        await renderPage({});

        expect(screen.queryByTestId("interactive-map")).not.toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Robot coverage map"}).closest("[aria-busy]")).not.toBeNull();
    });

    it("offers a retry when the map cannot be loaded", async () => {
        const refetch = vi.fn();
        await renderPage({isError: true, refetch: refetch});

        expect(screen.getByText("Error loading map data")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", {name: "Retry"}));

        expect(refetch).toHaveBeenCalledTimes(1);
    });
});
