import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RawMapData } from "@api/RawMapData";
import fixtureMap from "../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import MapView from "../MapView";
import { useMapRenderer } from "../useMapRenderer";
import { useRobotMapQuery } from "@api/hooks";

vi.mock("@api/hooks", () => {
    return {
        useRobotMapQuery: vi.fn(),
    };
});

vi.mock("../useMapRenderer", () => {
    return {
        useMapRenderer: vi.fn(),
    };
});

const mockedQuery = vi.mocked(useRobotMapQuery);
const mockedRenderer = vi.mocked(useMapRenderer);

const mockQueryResult = (result: Record<string, unknown>) => {
    mockedQuery.mockReturnValue({
        data: undefined,
        isPending: false,
        isError: false,
        refetch: vi.fn(),
        ...result,
    } as unknown as ReturnType<typeof useRobotMapQuery>);
};

describe("MapView", () => {
    beforeEach(() => {
        mockedQuery.mockReset();
        mockedRenderer.mockReset();
        delete document.documentElement.dataset.theme;
    });

    it("shows a placeholder while the map is loading", () => {
        mockQueryResult({isPending: true});

        render(<MapView/>);

        expect(screen.getByTestId("map-loading")).toBeInTheDocument();
        expect(mockedRenderer).not.toHaveBeenCalled();
    });

    it("shows \"No map yet\" for the default map", () => {
        mockQueryResult({
            data: {...fixtureMap, metaData: {...fixtureMap.metaData, defaultMap: true}},
        });

        render(<MapView/>);

        expect(screen.getByText("No map yet")).toBeInTheDocument();
        expect(mockedRenderer).not.toHaveBeenCalled();
    });

    it("offers a retry that refetches the map when loading fails", async () => {
        const refetch = vi.fn();
        mockQueryResult({isError: true, refetch: refetch});

        render(<MapView/>);

        expect(screen.getByText("Couldn't load map")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", {name: "Retry"}));
        expect(refetch).toHaveBeenCalledTimes(1);
    });

    it("hands the map to the renderer", () => {
        const map = fixtureMap as unknown as RawMapData;
        mockQueryResult({data: map});

        render(<MapView interactive/>);

        expect(mockedRenderer).toHaveBeenCalledWith(
            expect.objectContaining({current: expect.any(HTMLCanvasElement)}),
            map,
            {interactive: true, paletteMode: "dark"}
        );
    });

    it("follows theme changes on the document", async () => {
        mockQueryResult({data: fixtureMap});

        render(<MapView/>);
        document.documentElement.dataset.theme = "light";

        await waitFor(() => {
            expect(mockedRenderer).toHaveBeenLastCalledWith(
                expect.anything(),
                fixtureMap,
                {interactive: false, paletteMode: "light"}
            );
        });
    });
});
