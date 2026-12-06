import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CRTCompositor, FetchSource, Player } from "jsmpeg";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDuststreamingConfigurationQuery, useDuststreamingPropertiesQuery } from "@api/hooks";
import "../../../apiBase";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import CameraPage from "../../CameraPage";
import CameraScreen from "../CameraScreen";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useDuststreamingConfigurationQuery: vi.fn(),
        useDuststreamingPropertiesQuery: vi.fn(),
    };
});

const destroy = vi.fn();

vi.mock("jsmpeg", () => {
    return {
        Player: vi.fn(function Player() {
            return {destroy: destroy};
        }),
        FetchSource: vi.fn(),
        CRTCompositor: vi.fn(),
    };
});

const queryResult = (data: unknown): never => {
    return {data: data, isPending: data === undefined, isError: false} as never;
};

interface Fixture {
    capabilities?: Capability[];
    enabled?: boolean;
    installed?: boolean;
}

const renderCamera = ({capabilities = [Capability.Duststreaming], enabled, installed = true}: Fixture, path = "/camera") => {
    vi.mocked(useDuststreamingConfigurationQuery).mockReturnValue(queryResult(enabled === undefined ? undefined : {enabled: enabled}));
    vi.mocked(useDuststreamingPropertiesQuery).mockReturnValue(queryResult({width: 640, height: 480, duststreamerInstalled: installed}));

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[path]}>
                <CapabilitiesProvider>
                    <Routes>
                        <Route path="/" element={<p>Home</p>}/>
                        <Route path="/camera" element={<CameraScreen/>}/>
                        <Route path="/lazy" element={<CameraPage/>}/>
                    </Routes>
                </CapabilitiesProvider>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

describe("CameraPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("loads the camera screen on demand for its route", async () => {
        renderCamera({enabled: true, installed: false}, "/lazy");

        expect(await screen.findByRole("button", {name: "Show full screen"})).toBeInTheDocument();
    });

    it.each([
        ["unsupported", {capabilities: [], enabled: true}],
        ["switched off", {enabled: false}],
    ])("is not offered when dust streaming is %s", (_name, fixture) => {
        renderCamera(fixture);

        expect(screen.getByText("Home")).toBeInTheDocument();
    });

    it("plays the stream from the API next to this UI and stops it when left", async () => {
        const {unmount} = renderCamera({enabled: true});

        expect(screen.getByRole("heading", {name: "Camera", level: 1})).toBeInTheDocument();
        await waitFor(() => expect(Player).toHaveBeenCalledTimes(1));

        const [url, options] = vi.mocked(Player).mock.calls[0];
        expect(url).toBe("../api/v2/robot/capabilities/DuststreamingCapability/stream");
        expect(options).toMatchObject({
            source: FetchSource,
            autoplay: true,
            reconnectInterval: 3,
            decodeFirstFrame: false,
            videoWidth: 640,
            videoHeight: 480,
        });
        expect(options.canvas).toBeInstanceOf(HTMLCanvasElement);

        options.createRenderer!({} as never);
        expect(CRTCompositor).toHaveBeenCalledWith({}, {label: "VALETUDO"});

        unmount();
        expect(destroy).toHaveBeenCalledTimes(1);
    });

    it("shows a placeholder when the stream helper is not installed", () => {
        renderCamera({enabled: true, installed: false});

        expect(screen.getByRole("img", {name: "Camera stream unavailable"})).toBeInTheDocument();
        expect(Player).not.toHaveBeenCalled();
    });

    it("waits for the configuration before deciding", () => {
        renderCamera({enabled: undefined});

        expect(screen.queryByText("Home")).not.toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Camera", level: 1})).toBeInTheDocument();
    });

    it("toggles full screen by click and leaves it with Escape", () => {
        renderCamera({enabled: true, installed: false});

        fireEvent.click(screen.getByRole("button", {name: "Show full screen"}));
        expect(screen.getByRole("button", {name: "Exit full screen"})).toBeInTheDocument();

        fireEvent.keyDown(window, {key: "Escape"});
        expect(screen.getByRole("button", {name: "Show full screen"})).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", {name: "Show full screen"}));
        fireEvent.click(screen.getByRole("button", {name: "Exit full screen"}));
        expect(screen.getByRole("button", {name: "Show full screen"})).toBeInTheDocument();
    });
});
