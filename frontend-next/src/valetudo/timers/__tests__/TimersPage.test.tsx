import {
    useMapSegmentationPropertiesQuery,
    usePresetSelectionsQuery,
    useSegmentsQuery,
    useTimerActionMutation,
    useTimerCreationMutation,
    useTimerDeletionMutation,
    useTimerInfoQuery,
    useTimerModificationMutation,
    useTimerPropertiesQuery,
} from "@api/hooks";
import {
    Capability,
    Timer,
    TimerInformation,
    TimerProperties,
    ValetudoTimerActionType,
    ValetudoTimerPreActionType,
} from "@api/types";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TimersPage from "../../TimersPage";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useMapSegmentationPropertiesQuery: vi.fn(),
        usePresetSelectionsQuery: vi.fn(),
        useSegmentsQuery: vi.fn(),
        useTimerActionMutation: vi.fn(),
        useTimerCreationMutation: vi.fn(),
        useTimerDeletionMutation: vi.fn(),
        useTimerInfoQuery: vi.fn(),
        useTimerModificationMutation: vi.fn(),
        useTimerPropertiesQuery: vi.fn(),
    };
});

const MORNING: Timer = {
    id: "a",
    enabled: true,
    label: "Morning",
    dow: [1, 2, 3, 4, 5],
    hour: 4,
    minute: 0,
    action: {type: ValetudoTimerActionType.FULL_CLEANUP, params: {}},
};

// 22:30 UTC on Sunday is 00:30 on Monday in UTC+2
const ROOMS: Timer = {
    id: "b",
    enabled: false,
    dow: [0],
    hour: 22,
    minute: 30,
    action: {type: ValetudoTimerActionType.SEGMENT_CLEANUP, params: {segment_ids: ["2", "1"], iterations: 2}},
    pre_actions: [{type: ValetudoTimerPreActionType.FAN_SPEED_CONTROL, params: {value: "max"}}],
};

const PROPERTIES: TimerProperties = {
    supportedActions: [ValetudoTimerActionType.FULL_CLEANUP, ValetudoTimerActionType.SEGMENT_CLEANUP],
    supportedPreActions: [ValetudoTimerPreActionType.FAN_SPEED_CONTROL, ValetudoTimerPreActionType.WATER_USAGE_CONTROL],
};

const createMutate = vi.fn();
const modifyMutate = vi.fn();
const deleteMutate = vi.fn();
const actionMutate = vi.fn();
const refetchTimers = vi.fn();

const queryResult = (data: unknown, isError = false) => {
    return {data: data, isPending: data === undefined && !isError, isError: isError, refetch: refetchTimers} as never;
};

interface Fixture {
    timers?: TimerInformation;
    timersError?: boolean;
    properties?: TimerProperties;
    segmentsError?: boolean;
}

const renderPage = async (fixture: Fixture = {}): Promise<void> => {
    vi.mocked(useTimerInfoQuery).mockReturnValue(
        queryResult(fixture.timersError ? undefined : fixture.timers ?? {a: MORNING, b: ROOMS}, fixture.timersError)
    );
    vi.mocked(useTimerPropertiesQuery).mockReturnValue(queryResult(fixture.properties ?? PROPERTIES));
    vi.mocked(useTimerCreationMutation).mockReturnValue({mutate: createMutate, isPending: false} as never);
    vi.mocked(useTimerModificationMutation).mockReturnValue({mutate: modifyMutate, isPending: false} as never);
    vi.mocked(useTimerDeletionMutation).mockReturnValue({mutate: deleteMutate, isPending: false} as never);
    vi.mocked(useTimerActionMutation).mockReturnValue({mutate: actionMutate, isPending: false} as never);
    vi.mocked(useSegmentsQuery).mockReturnValue(queryResult(fixture.segmentsError ? undefined : [
        {id: "1", name: "Hallway"},
        {id: "2", name: "Kitchen"},
        {id: "3"},
    ], fixture.segmentsError));
    vi.mocked(useMapSegmentationPropertiesQuery).mockReturnValue(queryResult({
        iterationCount: {min: 1, max: 3},
        customOrderSupport: true,
    }));
    vi.mocked(usePresetSelectionsQuery).mockImplementation(((capability: Capability) => {
        const presets: Record<string, string[]> = {
            [Capability.FanSpeedControl]: ["max", "low", "custom", "medium"],
            [Capability.WaterUsageControl]: ["low", "high"],
        };

        return queryResult(presets[capability]);
    }) as never);

    await act(async () => {
        render(
            <MemoryRouter initialEntries={["/timers"]}>
                <TimersPage/>
            </MemoryRouter>
        );
    });
};

const timerTile = (name: string): HTMLElement => {
    return screen.getByRole("region", {name: name});
};

const openEditor = async (user: ReturnType<typeof userEvent.setup>, tileName: string): Promise<HTMLElement> => {
    await user.click(within(timerTile(tileName)).getByRole("button", {name: "Edit"}));

    return screen.getByRole("dialog", {name: "Edit timer"});
};

const openAdd = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
    await user.click(screen.getByRole("button", {name: "Add timer"}));

    return screen.getByRole("dialog", {name: "Add timer"});
};

const weekday = (dialog: HTMLElement, name: string): HTMLElement => {
    return within(dialog).getByRole("button", {name: name});
};

describe("TimersPage", () => {
    beforeEach(() => {
        // UTC+2
        vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-120);
        createMutate.mockReset();
        modifyMutate.mockReset();
        deleteMutate.mockReset();
        actionMutate.mockReset();
        refetchTimers.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("shows a tile per timer with local time, UTC time, weekdays and action", async () => {
        await renderPage();

        const morning = timerTile("Morning");
        expect(within(morning).getByText("06:00")).toBeInTheDocument();
        expect(within(morning).getByText("04:00 UTC")).toBeInTheDocument();
        expect(within(morning).getByText("Full cleanup")).toBeInTheDocument();
        expect(within(morning).getByText("Runs on Monday, Tuesday, Wednesday, Thursday, Friday")).toBeInTheDocument();
        expect(within(morning).getByRole("switch", {name: "Enabled"})).toHaveAttribute("aria-checked", "true");

        const rooms = timerTile("Timer");
        expect(within(rooms).getByText("00:30")).toBeInTheDocument();
        expect(within(rooms).getByText("22:30 UTC")).toBeInTheDocument();
        expect(within(rooms).getByText("Runs on Monday")).toBeInTheDocument();
        expect(within(rooms).getByText("Segment cleanup")).toBeInTheDocument();
        expect(within(rooms).getByText("1 Pre-Action")).toBeInTheDocument();
        expect(within(rooms).getByRole("switch", {name: "Enabled"})).toHaveAttribute("aria-checked", "false");
    });

    it("says so when there are no timers", async () => {
        await renderPage({timers: {}});

        expect(screen.getByText("You currently don't have any timers configured in Valetudo.")).toBeInTheDocument();
    });

    it("offers a retry when the timers cannot be loaded", async () => {
        const user = userEvent.setup();
        await renderPage({timersError: true});

        expect(screen.getByText("Error loading timers")).toBeInTheDocument();
        await user.click(screen.getByRole("button", {name: "Retry"}));
        expect(refetchTimers).toHaveBeenCalled();
    });

    it("switches a timer off with the same payload an edit would send", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(within(timerTile("Morning")).getByRole("switch", {name: "Enabled"}));

        expect(modifyMutate).toHaveBeenCalledTimes(1);
        expect(modifyMutate.mock.calls[0][0]).toEqual({...MORNING, enabled: false});
    });

    it("deletes a timer only after confirming", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(within(timerTile("Morning")).getByRole("button", {name: "Delete"}));
        let sheet = screen.getByRole("dialog", {name: "Delete timer?"});
        expect(within(sheet).getByText("Do you really want to delete \"Morning\"?")).toBeInTheDocument();
        await user.click(within(sheet).getByRole("button", {name: "Cancel"}));
        expect(deleteMutate).not.toHaveBeenCalled();

        await user.click(within(timerTile("Timer")).getByRole("button", {name: "Delete"}));
        sheet = screen.getByRole("dialog", {name: "Delete timer?"});
        expect(within(sheet).getByText("Do you really want to delete this timer?")).toBeInTheDocument();
        await user.click(within(sheet).getByRole("button", {name: "Delete"}));

        expect(deleteMutate).toHaveBeenCalledWith("b");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("runs a timer now after confirming", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(within(timerTile("Morning")).getByRole("button", {name: "Run now"}));
        const sheet = screen.getByRole("dialog", {name: "Execute timer?"});
        expect(within(sheet).getByText("Do you really want to execute \"Morning\" right now?")).toBeInTheDocument();
        await user.click(within(sheet).getByRole("button", {name: "Execute"}));

        expect(actionMutate).toHaveBeenCalledWith({timerId: "a", timerAction: "execute_now"});
    });

    it("adds the default timer converted to UTC", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        expect(within(dialog).getByRole("switch", {name: "Enabled"})).toHaveAttribute("aria-checked", "true");
        expect(within(dialog).getByLabelText(/^Select time \(/)).toHaveValue("06:00");
        expect(within(dialog).getByText("UTC: 04:00")).toBeInTheDocument();
        expect(weekday(dialog, "Monday")).toHaveAttribute("aria-pressed", "true");
        expect(weekday(dialog, "Sunday")).toHaveAttribute("aria-pressed", "false");
        expect(within(dialog).getByRole("combobox", {name: "Action"})).toHaveValue(ValetudoTimerActionType.FULL_CLEANUP);

        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(createMutate).toHaveBeenCalledTimes(1);
        expect(createMutate.mock.calls[0][0]).toEqual({
            id: "",
            enabled: true,
            dow: [1, 2, 3, 4, 5],
            hour: 4,
            minute: 0,
            action: {type: ValetudoTimerActionType.FULL_CLEANUP, params: {}},
        });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("moves the weekdays back when the local time is shortly after midnight", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        fireEvent.change(within(dialog).getByLabelText(/^Select time \(/), {target: {value: "00:30"}});
        expect(within(dialog).getByText("UTC: 22:30")).toBeInTheDocument();
        await user.type(within(dialog).getByRole("textbox", {name: "Custom Label"}), "Night");
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(createMutate.mock.calls[0][0]).toEqual({
            id: "",
            enabled: true,
            label: "Night",
            dow: [0, 1, 2, 3, 4],
            hour: 22,
            minute: 30,
            action: {type: ValetudoTimerActionType.FULL_CLEANUP, params: {}},
        });
    });

    it("cancels without sending anything", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        await user.click(within(dialog).getByRole("button", {name: "Cancel"}));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(createMutate).not.toHaveBeenCalled();
    });

    it("edits a timer in local time and saves it in UTC", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openEditor(user, "Morning");
        const label = within(dialog).getByRole("textbox", {name: "Custom Label"});
        expect(label).toHaveValue("Morning");
        expect(within(dialog).getByLabelText(/^Select time \(/)).toHaveValue("06:00");

        await user.clear(label);
        await user.type(label, "A label that is far longer than allowed");
        expect(label).toHaveValue("A label that is far long");
        await user.click(within(dialog).getByRole("switch", {name: "Enabled"}));
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(modifyMutate.mock.calls[0][0]).toEqual({...MORNING, enabled: false, label: "A label that is far long"});
    });

    it("drops an emptied label", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openEditor(user, "Morning");
        await user.clear(within(dialog).getByRole("textbox", {name: "Custom Label"}));
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        const sent = modifyMutate.mock.calls[0][0] as Timer;
        expect(sent.label).toBeUndefined();
        expect(sent).toEqual({...MORNING, label: undefined});
    });

    it("needs at least one weekday", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
            await user.click(weekday(dialog, day));
        }

        expect(within(dialog).getByRole("button", {name: "Save"})).toBeDisabled();
        expect(within(dialog).getByText("Select at least one weekday.")).toBeInTheDocument();

        await user.click(weekday(dialog, "Saturday"));
        expect(weekday(dialog, "Saturday")).toHaveAttribute("aria-pressed", "true");
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(createMutate.mock.calls[0][0]).toMatchObject({dow: [6], hour: 4, minute: 0});
    });

    it("needs at least one room for a segment cleanup and sends rooms, iterations and order as the classic page", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        await user.selectOptions(within(dialog).getByRole("combobox", {name: "Action"}), "Segment cleanup");

        const save = within(dialog).getByRole("button", {name: "Save"});
        expect(save).toBeDisabled();
        expect(within(dialog).getByText("Select at least one segment.")).toBeInTheDocument();
        expect(within(dialog).getByRole("checkbox", {name: "Unnamed segment: 3"})).not.toBeChecked();

        await user.click(within(dialog).getByRole("checkbox", {name: "Kitchen"}));
        expect(save).toBeEnabled();
        await user.click(within(dialog).getByRole("checkbox", {name: "Hallway"}));
        await user.selectOptions(within(dialog).getByRole("combobox", {name: "Iterations"}), "2 Iterations");
        await user.click(within(dialog).getByRole("switch", {name: "Use custom order"}));
        await user.click(save);

        expect(createMutate.mock.calls[0][0]).toEqual({
            id: "",
            enabled: true,
            dow: [1, 2, 3, 4, 5],
            hour: 4,
            minute: 0,
            action: {
                type: ValetudoTimerActionType.SEGMENT_CLEANUP,
                params: {segment_ids: ["2", "1"], iterations: 2, custom_order: true},
            },
        });
    });

    it("disables saving again when the last room is removed", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openEditor(user, "Timer");
        expect(within(dialog).getByRole("combobox", {name: "Action"})).toHaveValue(ValetudoTimerActionType.SEGMENT_CLEANUP);
        expect(within(dialog).getByRole("combobox", {name: "Iterations"})).toHaveValue("2");
        expect(within(dialog).getByRole("checkbox", {name: "Kitchen"})).toBeChecked();
        expect(within(dialog).getByRole("checkbox", {name: "Hallway"})).toBeChecked();

        await user.click(within(dialog).getByRole("checkbox", {name: "Kitchen"}));
        await user.click(within(dialog).getByRole("checkbox", {name: "Hallway"}));

        expect(within(dialog).getByRole("button", {name: "Save"})).toBeDisabled();
    });

    it("shows an error when the segments cannot be loaded", async () => {
        const user = userEvent.setup();
        await renderPage({segmentsError: true});

        const dialog = await openAdd(user);
        await user.selectOptions(within(dialog).getByRole("combobox", {name: "Action"}), "Segment cleanup");

        expect(within(dialog).getByText(`Error loading ${Capability.MapSegmentation}`)).toBeInTheDocument();
    });

    it("changes and removes pre-actions as the classic page does", async () => {
        const user = userEvent.setup();
        await renderPage();

        let dialog = await openEditor(user, "Timer");
        let fan = within(dialog).getByRole("group", {name: "Set Fan to"});
        expect(within(fan).getByRole("switch", {name: "Set Fan to"})).toHaveAttribute("aria-checked", "true");
        const preset = within(fan).getByRole("combobox", {name: "Preset"});
        expect(preset).toHaveValue("max");
        expect(within(preset).getAllByRole("option").map(option => option.textContent)).toEqual(["Select…", "Low", "Medium", "Max"]);

        await user.selectOptions(preset, "Low");
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(modifyMutate.mock.calls[0][0]).toEqual({
            ...ROOMS,
            pre_actions: [{type: ValetudoTimerPreActionType.FAN_SPEED_CONTROL, params: {value: "low"}}],
        });

        dialog = await openEditor(user, "Timer");
        fan = within(dialog).getByRole("group", {name: "Set Fan to"});
        await user.click(within(fan).getByRole("switch", {name: "Set Fan to"}));
        await user.click(within(dialog).getByRole("button", {name: "Save"}));

        expect(modifyMutate.mock.calls[1][0]).toEqual({...ROOMS, pre_actions: []});
    });

    it("adds a pre-action only when it is switched on and has a preset", async () => {
        const user = userEvent.setup();
        await renderPage();

        const dialog = await openAdd(user);
        const water = within(dialog).getByRole("group", {name: "Set Water to"});
        await user.click(within(water).getByRole("switch", {name: "Set Water to"}));
        await user.click(within(dialog).getByRole("button", {name: "Save"}));
        expect(createMutate.mock.calls[0][0]).toMatchObject({pre_actions: []});

        const second = await openAdd(user);
        const water2 = within(second).getByRole("group", {name: "Set Water to"});
        await user.click(within(water2).getByRole("switch", {name: "Set Water to"}));
        await user.selectOptions(within(water2).getByRole("combobox", {name: "Preset"}), "High");
        await user.click(within(second).getByRole("button", {name: "Save"}));

        expect(createMutate.mock.calls[1][0]).toMatchObject({
            pre_actions: [{type: ValetudoTimerPreActionType.WATER_USAGE_CONTROL, params: {value: "high"}}],
        });
    });

    it("hides the pre-actions when the robot supports none", async () => {
        const user = userEvent.setup();
        await renderPage({properties: {supportedActions: [ValetudoTimerActionType.FULL_CLEANUP], supportedPreActions: []}});

        const dialog = await openAdd(user);

        expect(within(dialog).queryByRole("heading", {name: "Pre-Actions"})).not.toBeInTheDocument();
        expect(within(within(dialog).getByRole("combobox", {name: "Action"})).getAllByRole("option")).toHaveLength(1);
    });

    it("explains an action the robot no longer supports and does not save it", async () => {
        const user = userEvent.setup();
        await renderPage({
            timers: {c: {...MORNING, id: "c", label: "Odd", action: {type: "foo" as ValetudoTimerActionType, params: {}}}},
        });

        const dialog = await openEditor(user, "Odd");

        expect(within(dialog).getByText("The currently configured action does not exist. Please select a different action.")).toBeInTheDocument();
        expect(within(dialog).getByRole("button", {name: "Save"})).toBeDisabled();
    });

    it("opens the help text", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(screen.getByRole("button", {name: "Help"}));
        const sheet = screen.getByRole("dialog", {name: "Help"});

        expect(await within(sheet).findByText(/Timers allow you to execute a task at a specified time/)).toBeInTheDocument();
    });
});
