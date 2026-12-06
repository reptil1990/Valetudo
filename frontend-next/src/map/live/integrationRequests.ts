import { Capability, MapSegmentationActionRequestParameters, ZoneActionRequestParameters } from "@api/types";
import { floorObject } from "@api/utils";
import type { PointCoordinates } from "@classic/map/utils/types";

// What the classic "long-press the start button" dialog showed, plus where to send it
export interface IntegrationRequest {
    helperText: string;
    coordinatesWarning: boolean;
    capability: Capability;
    /** The capability's MQTT property that accepts the payload on its /set topic */
    mqttProperty: string;
    payload: string;
}

// The bodies mirror the client's send*Command functions, so the shown payload is exactly what the start button sends
const toPayload = (body: object): string => {
    return JSON.stringify(body, null, 2);
};

export const segmentCleanRequest = (parameters: MapSegmentationActionRequestParameters): IntegrationRequest => {
    return {
        helperText: "To start a cleanup of the currently selected segments with the currently configured parameters via MQTT or REST, simply use this payload.",
        coordinatesWarning: false,
        capability: Capability.MapSegmentation,
        mqttProperty: "clean",
        payload: toPayload({
            action: "start_segment_action",
            segment_ids: parameters.segment_ids,
            iterations: parameters.iterations ?? 1,
            customOrder: parameters.customOrder ?? false,
        }),
    };
};

export const zoneCleanRequest = (parameters: ZoneActionRequestParameters): IntegrationRequest => {
    return {
        helperText: "To start a cleanup of the currently drawn zones with the currently configured parameters via MQTT or REST, simply use this payload.",
        coordinatesWarning: true,
        capability: Capability.ZoneCleaning,
        mqttProperty: "start",
        payload: toPayload({
            action: "clean",
            zones: parameters.zones.map(floorObject),
            iterations: parameters.iterations,
        }),
    };
};

export const goToRequest = (point: PointCoordinates): IntegrationRequest => {
    return {
        helperText: "To trigger a \"Go To\" to the currently selected location via MQTT or REST, simply use this payload.",
        coordinatesWarning: true,
        capability: Capability.GoToLocation,
        mqttProperty: "go",
        payload: toPayload({
            action: "goto",
            coordinates: floorObject(point),
        }),
    };
};
