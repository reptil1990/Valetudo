import { afterEach, describe, expect, it, vi } from "vitest";
import { sendCleanSegmentsCommand, sendCleanZonesCommand, sendGoToCommand, valetudoAPI } from "@api/client";
import { Capability } from "@api/types";
import { goToRequest, IntegrationRequest, segmentCleanRequest, zoneCleanRequest } from "../integrationRequests";

// What the start button's client call puts on the wire
const sentRequest = async (send: () => Promise<void>): Promise<{ url: string, body: unknown }> => {
    const put = vi.spyOn(valetudoAPI, "put").mockResolvedValue({data: undefined});

    await send();

    expect(put).toHaveBeenCalledTimes(1);

    return {url: put.mock.calls[0][0], body: put.mock.calls[0][1]};
};

const expectSameRequest = (request: IntegrationRequest, sent: { url: string, body: unknown }): void => {
    expect(sent.url).toBe(`/robot/capabilities/${request.capability}`);
    expect(request.payload).toBe(JSON.stringify(sent.body, null, 2));
};

describe("integration requests", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("describes a room cleanup like the classic dialog and with the body the client sends", async () => {
        const parameters = {segment_ids: ["3", "1"], iterations: 2, customOrder: true};
        const request = segmentCleanRequest(parameters);

        expect(request.helperText).toBe(
            "To start a cleanup of the currently selected segments with the currently configured parameters via MQTT or REST, simply use this payload."
        );
        expect(request.coordinatesWarning).toBe(false);
        expect(request.capability).toBe(Capability.MapSegmentation);
        expect(request.mqttProperty).toBe("clean");
        expect(JSON.parse(request.payload)).toEqual({
            action: "start_segment_action",
            segment_ids: ["3", "1"],
            iterations: 2,
            customOrder: true,
        });
        expectSameRequest(request, await sentRequest(() => sendCleanSegmentsCommand(parameters)));
    });

    it("fills in the client's defaults for a room cleanup", async () => {
        const parameters = {segment_ids: ["7"]};

        expectSameRequest(segmentCleanRequest(parameters), await sentRequest(() => sendCleanSegmentsCommand(parameters)));
    });

    it("describes a zone cleanup with floored coordinates, as the client sends them", async () => {
        const parameters = {
            zones: [{
                points: {
                    pA: {x: 10.6, y: 20.2},
                    pB: {x: 30.9, y: 20.2},
                    pC: {x: 30.9, y: 40.5},
                    pD: {x: 10.6, y: 40.5},
                },
            }],
            iterations: 3,
        };
        const request = zoneCleanRequest(parameters);

        expect(request.helperText).toBe(
            "To start a cleanup of the currently drawn zones with the currently configured parameters via MQTT or REST, simply use this payload."
        );
        expect(request.coordinatesWarning).toBe(true);
        expect(request.capability).toBe(Capability.ZoneCleaning);
        expect(request.mqttProperty).toBe("start");
        expect(JSON.parse(request.payload)).toEqual({
            action: "clean",
            zones: [{points: {pA: {x: 10, y: 20}, pB: {x: 30, y: 20}, pC: {x: 30, y: 40}, pD: {x: 10, y: 40}}}],
            iterations: 3,
        });
        expectSameRequest(request, await sentRequest(() => sendCleanZonesCommand(parameters)));
    });

    it("describes a go-to with floored coordinates, as the client sends them", async () => {
        const point = {x: 123.7, y: 456.2};
        const request = goToRequest(point);

        expect(request.helperText).toBe(
            "To trigger a \"Go To\" to the currently selected location via MQTT or REST, simply use this payload."
        );
        expect(request.coordinatesWarning).toBe(true);
        expect(request.capability).toBe(Capability.GoToLocation);
        expect(request.mqttProperty).toBe("go");
        expect(JSON.parse(request.payload)).toEqual({action: "goto", coordinates: {x: 123, y: 456}});
        expectSameRequest(request, await sentRequest(() => sendGoToCommand(point)));
    });
});
