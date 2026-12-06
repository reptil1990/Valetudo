import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    useCleanSegmentsMutation,
    useCleanZonesMutation,
    useGoToMutation,
    useMapSegmentationPropertiesQuery,
    useMQTTConfigurationQuery,
    useMQTTPropertiesQuery,
    useRobotStatusQuery,
    useZonePropertiesQuery,
} from "@api/hooks";
import { sendCleanSegmentsCommand, sendCleanZonesCommand, sendGoToCommand, valetudoAPI } from "@api/client";
import type { MapSegmentationActionRequestParameters, ZoneActionRequestParameters } from "@api/types";
import GoToTargetClientStructure from "@classic/map/structures/client_structures/GoToTargetClientStructure";
import ZoneClientStructure from "@classic/map/structures/client_structures/ZoneClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import GoToActions from "../GoToActions";
import SegmentActions from "../SegmentActions";
import ZoneActions from "../ZoneActions";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useCleanSegmentsMutation: vi.fn(),
        useCleanZonesMutation: vi.fn(),
        useGoToMutation: vi.fn(),
        useMapSegmentationPropertiesQuery: vi.fn(),
        useMQTTConfigurationQuery: vi.fn(),
        useMQTTPropertiesQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
        useZonePropertiesQuery: vi.fn(),
    };
});

const segmentMutate = vi.fn();
const zoneMutate = vi.fn();
const goToMutate = vi.fn();

const queryResult = (data: unknown, isError = false): never => {
    return {data: data, isPending: data === undefined && !isError, isError: isError, refetch: vi.fn()} as never;
};

interface MqttFixture {
    config?: { topicPrefix: string, identifier: string } | "error";
    defaults?: { topicPrefix: string, identifier: string } | "error";
}

const setup = (mqtt: MqttFixture = {}): void => {
    vi.mocked(useRobotStatusQuery).mockImplementation(((select?: (s: unknown) => unknown) => {
        const status = {value: "docked", flag: "none"};

        return queryResult(select ? select(status) : status);
    }) as never);
    vi.mocked(useMapSegmentationPropertiesQuery).mockReturnValue(queryResult({
        iterationCount: {min: 1, max: 3},
        customOrderSupport: true,
    }));
    vi.mocked(useZonePropertiesQuery).mockReturnValue(queryResult({
        zoneCount: {min: 1, max: 3},
        iterationCount: {min: 1, max: 2},
    }));
    vi.mocked(useCleanSegmentsMutation).mockReturnValue({mutate: segmentMutate, isPending: false} as never);
    vi.mocked(useCleanZonesMutation).mockReturnValue({mutate: zoneMutate, isPending: false} as never);
    vi.mocked(useGoToMutation).mockReturnValue({mutate: goToMutate, isPending: false} as never);

    const config = mqtt.config ?? {topicPrefix: "", identifier: ""};
    const defaults = mqtt.defaults ?? {topicPrefix: "valetudo", identifier: "SillyRobot"};
    vi.mocked(useMQTTConfigurationQuery).mockReturnValue(config === "error" ?
        queryResult(undefined, true) :
        queryResult({customizations: {topicPrefix: config.topicPrefix}, identity: {identifier: config.identifier}}));
    vi.mocked(useMQTTPropertiesQuery).mockReturnValue(defaults === "error" ?
        queryResult(undefined, true) :
        queryResult({
            defaults: {customizations: {topicPrefix: defaults.topicPrefix}, identity: {identifier: defaults.identifier}},
            optionalExposableCapabilities: [],
        }));
};

// The body the start button's mutation puts on the wire
const sentBody = async (send: () => Promise<void>): Promise<unknown> => {
    const put = vi.spyOn(valetudoAPI, "put").mockResolvedValue({data: undefined});
    await send();
    const body = put.mock.calls[0][1];
    put.mockRestore();

    return body;
};

const endpoint = (capability: string): string => {
    return `PUT ${new URL(`${valetudoAPI.defaults.baseURL}/robot/capabilities/${capability}`, window.location.href).href}`;
};

const payloadText = (): string => {
    return within(screen.getByRole("dialog", {name: "Connect with other applications"})).getByTestId("integration-payload").textContent ?? "";
};

const closeSheet = async (): Promise<void> => {
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Close"}));
};

const toCm = (point: PointCoordinates): PointCoordinates => {
    return {x: point.x * 5 + 0.4, y: point.y * 5 + 0.4};
};

describe("API request of the live map actions", () => {
    beforeEach(() => {
        segmentMutate.mockReset();
        zoneMutate.mockReset();
        goToMutate.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("offers the API request only once something is selected", () => {
        setup();
        render(<SegmentActions segments={[]} onClear={vi.fn()}/>);

        expect(screen.getByRole("button", {name: "Show API request"})).toBeDisabled();
    });

    it("shows the room request the start button sends, with REST endpoint and MQTT topic", async () => {
        setup();
        render(<SegmentActions segments={["3", "1"]} onClear={vi.fn()}/>);

        await userEvent.click(screen.getByRole("button", {name: /Iterations/}));
        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        const dialog = screen.getByRole("dialog", {name: "Connect with other applications"});
        expect(within(dialog).getByText(
            "To start a cleanup of the currently selected segments with the currently configured parameters via MQTT or REST, simply use this payload."
        )).toBeInTheDocument();
        expect(within(dialog).queryByRole("note")).not.toBeInTheDocument();
        expect(within(dialog).getByText(endpoint("MapSegmentationCapability"))).toBeInTheDocument();
        expect(within(dialog).getByText("valetudo/SillyRobot/MapSegmentationCapability/clean/set")).toBeInTheDocument();
        const shown = payloadText();

        await closeSheet();
        await userEvent.click(screen.getByRole("button", {name: "Clean 2 rooms"}));

        expect(segmentMutate).toHaveBeenCalledTimes(1);
        const variables = segmentMutate.mock.calls[0][0] as MapSegmentationActionRequestParameters;
        expect(shown).toBe(JSON.stringify(await sentBody(() => sendCleanSegmentsCommand(variables)), null, 2));
        expect(JSON.parse(shown)).toEqual({action: "start_segment_action", segment_ids: ["3", "1"], iterations: 2, customOrder: true});
    });

    it("opens the request on a long press of the start button without starting", () => {
        vi.useFakeTimers();
        setup();
        render(<SegmentActions segments={["3"]} onClear={vi.fn()}/>);
        const start = screen.getByRole("button", {name: "Clean 1 room"});

        fireEvent.pointerDown(start, {button: 0});
        act(() => {
            vi.advanceTimersByTime(499);
        });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(screen.getByRole("dialog", {name: "Connect with other applications"})).toBeInTheDocument();

        fireEvent.pointerUp(start, {button: 0});
        fireEvent.click(start, {detail: 1});

        expect(segmentMutate).not.toHaveBeenCalled();
    });

    it("starts on a short press", () => {
        vi.useFakeTimers();
        setup();
        render(<SegmentActions segments={["3"]} onClear={vi.fn()}/>);
        const start = screen.getByRole("button", {name: "Clean 1 room"});

        fireEvent.pointerDown(start, {button: 0});
        act(() => {
            vi.advanceTimersByTime(300);
        });
        fireEvent.pointerUp(start, {button: 0});
        fireEvent.click(start, {detail: 1});
        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(segmentMutate).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("does not open the request when the press moves away", () => {
        vi.useFakeTimers();
        setup();
        render(<SegmentActions segments={["3"]} onClear={vi.fn()}/>);
        const start = screen.getByRole("button", {name: "Clean 1 room"});

        fireEvent.pointerDown(start, {button: 0, clientX: 10, clientY: 10});
        fireEvent.pointerMove(start, {clientX: 40, clientY: 10});
        act(() => {
            vi.advanceTimersByTime(600);
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("prefers the configured MQTT prefix and identifier", async () => {
        setup({config: {topicPrefix: "home", identifier: "Rocky"}});
        render(<SegmentActions segments={["3"]} onClear={vi.fn()}/>);

        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        expect(screen.getByText("home/Rocky/MapSegmentationCapability/clean/set")).toBeInTheDocument();
    });

    it("says when the MQTT topic cannot be determined", async () => {
        setup({config: "error", defaults: "error"});
        render(<SegmentActions segments={["3"]} onClear={vi.fn()}/>);

        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        expect(screen.getByText("Couldn't load the MQTT configuration")).toBeInTheDocument();
    });

    it("shows the zone request the start button sends, with the coordinates warning", async () => {
        setup();
        const zones = [new ZoneClientStructure(10, 20, 30, 40, false)];
        render(<ZoneActions zones={zones} convertPixelCoordinatesToCMSpace={toCm} onClear={vi.fn()} onAdd={vi.fn()}/>);

        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        const dialog = screen.getByRole("dialog", {name: "Connect with other applications"});
        expect(within(dialog).getByText(
            "To start a cleanup of the currently drawn zones with the currently configured parameters via MQTT or REST, simply use this payload."
        )).toBeInTheDocument();
        expect(within(dialog).getByRole("note")).toHaveTextContent("Please note that the coordinates displayed here can become invalid if the underlying map changes.");
        expect(within(dialog).getByText(endpoint("ZoneCleaningCapability"))).toBeInTheDocument();
        expect(within(dialog).getByText("valetudo/SillyRobot/ZoneCleaningCapability/start/set")).toBeInTheDocument();
        const shown = payloadText();

        await closeSheet();
        await userEvent.click(screen.getByRole("button", {name: "Clean 1 zone"}));

        const variables = zoneMutate.mock.calls[0][0] as ZoneActionRequestParameters;
        expect(shown).toBe(JSON.stringify(await sentBody(() => sendCleanZonesCommand(variables)), null, 2));
        expect(JSON.parse(shown).zones[0].points.pA).toEqual({x: 50, y: 100});
    });

    it("shows the go-to request the start button sends", async () => {
        setup();
        render(<GoToActions goToTarget={new GoToTargetClientStructure(10.3, 20.7)} convertPixelCoordinatesToCMSpace={toCm} onClear={vi.fn()}/>);

        await userEvent.click(screen.getByRole("button", {name: "Show API request"}));

        const dialog = screen.getByRole("dialog", {name: "Connect with other applications"});
        expect(within(dialog).getByText(
            "To trigger a \"Go To\" to the currently selected location via MQTT or REST, simply use this payload."
        )).toBeInTheDocument();
        expect(within(dialog).getByRole("note")).toBeInTheDocument();
        expect(within(dialog).getByText(endpoint("GoToLocationCapability"))).toBeInTheDocument();
        expect(within(dialog).getByText("valetudo/SillyRobot/GoToLocationCapability/go/set")).toBeInTheDocument();
        const shown = payloadText();

        await closeSheet();
        await userEvent.click(screen.getByRole("button", {name: "Go"}));

        const point = goToMutate.mock.calls[0][0] as PointCoordinates;
        expect(shown).toBe(JSON.stringify(await sentBody(() => sendGoToCommand(point)), null, 2));
        expect(JSON.parse(shown)).toEqual({action: "goto", coordinates: {x: 51, y: 103}});
    });

    it("has no API request without a go-to target", () => {
        setup();
        render(<GoToActions goToTarget={undefined} convertPixelCoordinatesToCMSpace={toCm} onClear={vi.fn()}/>);

        expect(screen.getByRole("button", {name: "Show API request"})).toBeDisabled();
    });
});
