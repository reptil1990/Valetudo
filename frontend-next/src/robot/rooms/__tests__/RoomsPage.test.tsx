import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { SnackbarProvider } from "notistack";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    useCleanSegmentsMutation,
    useMapSegmentationPropertiesQuery,
    useMQTTConfigurationQuery,
    useMQTTPropertiesQuery,
    useRobotStatusQuery,
    useSegmentsQuery,
} from "@api/hooks";
import { fetchMapCustomizations, sendCleanSegmentsCommand, sendMapCustomizations, valetudoAPI } from "@api/client";
import { Capability, Segment } from "@api/types";
import { Toast } from "../../../components";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import RoomsPage from "../../RoomsPage";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useCleanSegmentsMutation: vi.fn(),
        useMapSegmentationPropertiesQuery: vi.fn(),
        useMQTTConfigurationQuery: vi.fn(),
        useMQTTPropertiesQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
        useSegmentsQuery: vi.fn(),
    };
});

vi.mock("@api/client", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/client")>(),
        fetchMapCustomizations: vi.fn(),
        sendMapCustomizations: vi.fn(),
    };
});

const toastComponents = {default: Toast, success: Toast, error: Toast, warning: Toast, info: Toast};

const ROOMS: Segment[] = [
    {id: "1", name: "Kitchen"},
    {id: "2", name: "Bathroom"},
    {id: "3"},
];

interface Fixture {
    capabilities?: Capability[];
    segments?: Segment[];
    status?: string;
    iterationMax?: number;
    customOrderSupport?: boolean;
    segmentsError?: boolean;
    segmentColors?: Record<string, string> | "pending";
}

const mutate = vi.fn();
let mutationOptions: { onSuccess?: () => void } | undefined;
let refetchSegments = vi.fn();

const queryResult = (data: unknown, refetch = vi.fn()): never => {
    return {data: data, isPending: data === undefined, isError: false, refetch: refetch} as never;
};

const renderPage = async (fixture: Fixture = {}): Promise<void> => {
    vi.mocked(useSegmentsQuery).mockReturnValue(fixture.segmentsError ?
        {data: undefined, isPending: false, isError: true, refetch: refetchSegments} as never :
        queryResult(fixture.segments ?? ROOMS, refetchSegments));
    vi.mocked(useMapSegmentationPropertiesQuery).mockReturnValue(queryResult({
        iterationCount: {min: 1, max: fixture.iterationMax ?? 3},
        customOrderSupport: fixture.customOrderSupport ?? true,
    }));
    vi.mocked(useRobotStatusQuery).mockImplementation(((select?: (s: unknown) => unknown) => {
        const status = {value: fixture.status ?? "docked", flag: "none"};

        return queryResult(select ? select(status) : status);
    }) as never);
    // The mutation turns pending when it is sent, like the real one
    vi.mocked(useCleanSegmentsMutation).mockImplementation(((options: { onSuccess?: () => void }) => {
        mutationOptions = options;
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const [isPending, setPending] = React.useState(false);

        return {
            mutate: (variables: unknown) => {
                mutate(variables);
                setPending(true);
            },
            isPending: isPending,
        };
    }) as never);

    vi.mocked(useMQTTConfigurationQuery).mockReturnValue(queryResult({
        customizations: {topicPrefix: ""},
        identity: {identifier: ""},
    }));
    vi.mocked(useMQTTPropertiesQuery).mockReturnValue(queryResult({
        defaults: {customizations: {topicPrefix: "valetudo"}, identity: {identifier: "SillyRobot"}},
        optionalExposableCapabilities: [],
    }));

    let segmentColors = fixture.segmentColors === "pending" ? {} : fixture.segmentColors ?? {};
    vi.mocked(fetchMapCustomizations).mockImplementation(fixture.segmentColors === "pending" ? () => new Promise(() => undefined) : async () => {
        return {segmentColors: segmentColors};
    });
    vi.mocked(sendMapCustomizations).mockImplementation(async customizations => {
        segmentColors = customizations.segmentColors;
    });

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? [Capability.MapSegmentation]);

    await act(async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SnackbarProvider maxSnack={3} Components={toastComponents}>
                    <CapabilitiesProvider>
                        <MemoryRouter initialEntries={["/rooms"]}>
                            <RoomsPage/>
                        </MemoryRouter>
                    </CapabilitiesProvider>
                </SnackbarProvider>
            </QueryClientProvider>
        );
    });
};

const startButton = (): HTMLElement => {
    return screen.getByRole("button", {name: /^(Clean \d+ rooms?|Select rooms)$/});
};

const swatch = async (room: string): Promise<HTMLElement> => {
    const button = screen.getByRole("button", {name: `Colour of ${room}`});
    await waitFor(() => expect(button).toBeEnabled());

    return button;
};

const openColorSheet = async (room: string): Promise<HTMLElement> => {
    await userEvent.click(await swatch(room));

    return screen.getByRole("dialog", {name: `Colour of ${room}`});
};

describe("RoomsPage", () => {
    beforeEach(() => {
        vi.mocked(sendMapCustomizations).mockReset();
        mutate.mockReset();
        mutationOptions = undefined;
        refetchSegments = vi.fn();
    });

    it("lists every room with a checkbox and names unnamed rooms by their id", async () => {
        await renderPage();

        expect(screen.getByRole("heading", {name: "Rooms", level: 1})).toBeInTheDocument();
        expect(screen.getAllByRole("checkbox")).toHaveLength(3);
        expect(screen.getByRole("checkbox", {name: "Kitchen"})).not.toBeChecked();
        expect(screen.getByRole("checkbox", {name: "Bathroom"})).not.toBeChecked();
        expect(screen.getByRole("checkbox", {name: "Room 3"})).not.toBeChecked();
    });

    it("links to the live map", async () => {
        await renderPage();

        expect(screen.getByRole("link", {name: "Show on map"})).toHaveAttribute("href", "/map");
    });

    it("starts disabled with \"Select rooms\" until a room is chosen", async () => {
        await renderPage();

        expect(startButton()).toHaveTextContent("Select rooms");
        expect(startButton()).toBeDisabled();

        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));

        expect(startButton()).toHaveTextContent("Clean 1 room");
        expect(startButton()).toBeEnabled();

        await userEvent.click(screen.getByRole("button", {name: "Clear selection"}));

        expect(screen.getByRole("checkbox", {name: "Kitchen"})).not.toBeChecked();
        expect(startButton()).toHaveTextContent("Select rooms");
    });

    it("sends the live map's payload for 2 rooms, 2 iterations and custom order", async () => {
        await renderPage({iterationMax: 3, customOrderSupport: true});

        await userEvent.click(screen.getByRole("checkbox", {name: "Bathroom"}));
        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));
        await userEvent.click(within(screen.getByRole("group", {name: "Iterations"})).getByRole("button", {name: "Increase"}));
        await userEvent.click(screen.getByRole("button", {name: "Clean 2 rooms"}));

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate).toHaveBeenCalledWith({segment_ids: ["2", "1"], iterations: 2, customOrder: true});
    });

    it("numbers the rooms in tap order when the robot supports a custom order", async () => {
        await renderPage({customOrderSupport: true});

        await userEvent.click(screen.getByRole("checkbox", {name: "Room 3"}));
        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));

        expect(screen.getByRole("checkbox", {name: "Room 3"})).toHaveAccessibleDescription("Order 1");
        expect(screen.getByRole("checkbox", {name: "Kitchen"})).toHaveAccessibleDescription("Order 2");

        await userEvent.click(screen.getByRole("checkbox", {name: "Room 3"}));

        expect(screen.getByRole("checkbox", {name: "Room 3"})).not.toBeChecked();
        expect(screen.getByRole("checkbox", {name: "Kitchen"})).toHaveAccessibleDescription("Order 1");
    });

    it("shows neither order nor iterations when the robot supports neither", async () => {
        await renderPage({iterationMax: 1, customOrderSupport: false});

        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));

        expect(screen.getByRole("checkbox", {name: "Kitchen"})).toBeChecked();
        expect(screen.getByRole("checkbox", {name: "Kitchen"})).not.toHaveAccessibleDescription(/Order/);
        expect(screen.queryByRole("group", {name: "Iterations"})).not.toBeInTheDocument();

        await userEvent.click(startButton());

        expect(mutate).toHaveBeenCalledWith({segment_ids: ["1"], iterations: 1, customOrder: false});
    });

    it("limits the iteration count to the robot's maximum", async () => {
        await renderPage({iterationMax: 2});

        const iterations = screen.getByRole("group", {name: "Iterations"});
        expect(within(iterations).getByRole("button", {name: "Decrease"})).toBeDisabled();
        await userEvent.click(within(iterations).getByRole("button", {name: "Increase"}));

        expect(within(iterations).getByRole("status")).toHaveTextContent("2×");
        expect(within(iterations).getByRole("button", {name: "Increase"})).toBeDisabled();
    });

    it("disables the start button while the robot is busy", async () => {
        await renderPage({status: "cleaning"});

        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));

        expect(startButton()).toHaveTextContent("Clean 1 room");
        expect(startButton()).toBeDisabled();
        expect(screen.getByText("Cannot start room cleaning while the robot is busy")).toBeInTheDocument();
    });

    it("does not send twice while the command is pending and clears the selection afterwards", async () => {
        await renderPage();

        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));
        await userEvent.click(startButton());

        expect(startButton()).toBeDisabled();
        await userEvent.click(startButton());
        expect(mutate).toHaveBeenCalledTimes(1);

        React.act(() => {
            mutationOptions?.onSuccess?.();
        });

        expect(screen.getByRole("checkbox", {name: "Kitchen"})).not.toBeChecked();
    });

    it("explains when the robot has not reported any rooms yet", async () => {
        await renderPage({segments: []});

        expect(screen.getByText("This robot has not reported any rooms yet.")).toBeInTheDocument();
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Select rooms"})).not.toBeInTheDocument();
        expect(screen.getByRole("link", {name: "Show on map"})).toBeInTheDocument();
    });

    it("lists many rooms and truncates long names but keeps them readable", async () => {
        const longName = "The very long room name of the guest bathroom on the upper floor next to the stairs";
        const many: Segment[] = Array.from({length: 40}, (_, i) => {
            return {id: String(i + 1), name: i === 0 ? longName : `Room name ${i + 1}`};
        });
        await renderPage({segments: many});

        expect(screen.getAllByRole("checkbox")).toHaveLength(40);

        const name = screen.getByText(longName);
        expect(name).toHaveAttribute("title", longName);
        expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
        expect(getComputedStyle(name).whiteSpace).toBe("nowrap");
        expect(screen.getByRole("checkbox", {name: longName})).toBeInTheDocument();
    });

    it("offers a retry when the rooms cannot be loaded", async () => {
        await renderPage({segmentsError: true});

        await userEvent.click(screen.getByRole("button", {name: "Retry"}));

        expect(refetchSegments).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });

    it("says so when the robot does not support room cleaning", async () => {
        await renderPage({capabilities: []});

        expect(screen.getByText("This robot does not support room cleaning.")).toBeInTheDocument();
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });

    it("shows the API request of the start button, the same payload the live map sends", async () => {
        await renderPage({iterationMax: 3, customOrderSupport: true});

        expect(screen.getByRole("button", {name: "Show API request"})).toBeDisabled();

        await userEvent.click(screen.getByRole("checkbox", {name: "Bathroom"}));
        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));
        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        const dialog = screen.getByRole("dialog", {name: "Connect with other applications"});
        expect(within(dialog).getByText(
            "To start a cleanup of the currently selected segments with the currently configured parameters via MQTT or REST, simply use this payload."
        )).toBeInTheDocument();
        expect(within(dialog).getByText("valetudo/SillyRobot/MapSegmentationCapability/clean/set")).toBeInTheDocument();
        const shown = within(dialog).getByTestId("integration-payload").textContent;

        await userEvent.click(within(dialog).getByRole("button", {name: "Close"}));
        await userEvent.click(startButton());

        const put = vi.spyOn(valetudoAPI, "put").mockResolvedValue({data: undefined});
        await sendCleanSegmentsCommand(mutate.mock.calls[0][0]);
        expect(shown).toBe(JSON.stringify(put.mock.calls[0][1], null, 2));
        put.mockRestore();
    });

    it("opens the API request on a long press of the start button without starting", async () => {
        await renderPage();
        await userEvent.click(screen.getByRole("checkbox", {name: "Kitchen"}));
        vi.useFakeTimers();

        try {
            fireEvent.pointerDown(startButton(), {button: 0});
            act(() => {
                vi.advanceTimersByTime(500);
            });
            fireEvent.pointerUp(startButton(), {button: 0});
            fireEvent.click(startButton(), {detail: 1});
        } finally {
            vi.useRealTimers();
        }

        expect(screen.getByRole("dialog", {name: "Connect with other applications"})).toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();
    });
    describe("room colours", () => {
        it("shows each room's chosen colour and the automatic look for the others", async () => {
            await renderPage({segmentColors: {"1": "#ff7eb6", "3": "#123456"}});

            expect(await swatch("Kitchen")).toHaveAccessibleDescription("Pink");
            expect(screen.getByTestId("swatch-1")).toHaveStyle({backgroundColor: "#ff7eb6"});
            expect(await swatch("Room 3")).toHaveAccessibleDescription("Custom colour #123456");
            expect(await swatch("Bathroom")).toHaveAccessibleDescription("Automatic");
            expect(screen.getByTestId("swatch-2")).toHaveAttribute("data-automatic", "true");
        });

        it("does not toggle the room's selection when its swatch is tapped", async () => {
            await renderPage();

            const dialog = await openColorSheet("Kitchen");
            await userEvent.click(within(dialog).getByRole("button", {name: "Close"}));

            expect(screen.getByRole("checkbox", {name: "Kitchen"})).not.toBeChecked();
            expect(startButton()).toHaveTextContent("Select rooms");
        });

        it("sends the whole colour map with the chosen preset and closes the sheet", async () => {
            await renderPage({segmentColors: {"2": "#a78bfa"}});

            const dialog = await openColorSheet("Kitchen");
            await userEvent.click(within(dialog).getByRole("button", {name: "Pink"}));

            expect(sendMapCustomizations).toHaveBeenCalledTimes(1);
            expect(sendMapCustomizations).toHaveBeenCalledWith({segmentColors: {"2": "#a78bfa", "1": "#ff7eb6"}});
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            await waitFor(() => expect(screen.getByRole("button", {name: "Colour of Kitchen"})).toHaveAccessibleDescription("Pink"));
        });

        it("offers ten presets and marks the current one", async () => {
            await renderPage({segmentColors: {"1": "#4f8cff"}});

            const dialog = await openColorSheet("Kitchen");
            const presets = within(within(dialog).getByRole("group", {name: "Presets"})).getAllByRole("button");

            expect(presets).toHaveLength(10);
            expect(within(dialog).getByRole("button", {name: "Blue"})).toHaveAttribute("aria-pressed", "true");
            expect(within(dialog).getByRole("button", {name: "Automatic"})).toHaveAttribute("aria-pressed", "false");
        });

        it("removes the room's colour with \"Automatic\"", async () => {
            await renderPage({segmentColors: {"1": "#ff7eb6", "2": "#a78bfa"}});

            const dialog = await openColorSheet("Kitchen");
            await userEvent.click(within(dialog).getByRole("button", {name: "Automatic"}));

            expect(sendMapCustomizations).toHaveBeenCalledWith({segmentColors: {"2": "#a78bfa"}});
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            await waitFor(() => expect(screen.getByRole("button", {name: "Colour of Kitchen"})).toHaveAccessibleDescription("Automatic"));
        });

        it("sends the free colour only when it is applied", async () => {
            await renderPage();

            const dialog = await openColorSheet("Bathroom");
            const picker = within(dialog).getByLabelText("Custom colour");
            fireEvent.input(picker, {target: {value: "#102030"}});
            fireEvent.change(picker, {target: {value: "#123456"}});

            expect(sendMapCustomizations).not.toHaveBeenCalled();

            await userEvent.click(within(dialog).getByRole("button", {name: "Apply"}));

            expect(sendMapCustomizations).toHaveBeenCalledWith({segmentColors: {"2": "#123456"}});
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it("goes back to the robot's colour and shows a toast when saving fails", async () => {
            await renderPage({segmentColors: {"1": "#ff7eb6"}});
            vi.mocked(sendMapCustomizations).mockRejectedValueOnce(new Error("robot unreachable"));

            const dialog = await openColorSheet("Kitchen");
            await userEvent.click(within(dialog).getByRole("button", {name: "Teal"}));

            expect(await screen.findByRole("alert")).toHaveTextContent(/Map customizations.*robot unreachable/s);
            await waitFor(() => expect(screen.getByRole("button", {name: "Colour of Kitchen"})).toHaveAccessibleDescription("Pink"));
            expect(screen.getByTestId("swatch-1")).toHaveStyle({backgroundColor: "#ff7eb6"});
        });

        it("does not offer to change colours before the robot's colours are known", async () => {
            await renderPage({segmentColors: "pending"});

            expect(screen.getByRole("button", {name: "Colour of Kitchen"})).toBeDisabled();
        });
    });
});
