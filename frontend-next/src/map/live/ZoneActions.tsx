import { useCleanZonesMutation, useZonePropertiesQuery } from "@api/hooks";
import type { ZoneActionRequestParameters } from "@api/types";
import ZoneClientStructure from "@classic/map/structures/client_structures/ZoneClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import React from "react";
import { CapsuleButton } from "../../components";
import { ActionBar, ActionBarError, ActionBarLoading, IterationStepper, plural, useRobotCanStart } from "./ActionBar";
import { ApiRequestButton, useApiRequest } from "./ApiRequest";
import { zoneCleanRequest } from "./integrationRequests";

export interface ZoneActionsProps {
    zones: ZoneClientStructure[];
    convertPixelCoordinatesToCMSpace: (point: PointCoordinates) => PointCoordinates;
    onClear: () => void;
    onAdd: () => void;
}

const ZoneActions = ({zones, convertPixelCoordinatesToCMSpace, onClear, onAdd}: ZoneActionsProps): React.ReactElement => {
    const [iterationCount, setIterationCount] = React.useState(1);
    const {data: properties, isError, refetch} = useZonePropertiesQuery();
    const {mutate: cleanZones, isPending} = useCleanZonesMutation({onSuccess: onClear});
    const canStart = useRobotCanStart();
    const didAddZones = zones.length > 0;

    const parameters = (): ZoneActionRequestParameters => {
        return {
            zones: zones.map(zone => {
                return {
                    points: {
                        pA: convertPixelCoordinatesToCMSpace({x: zone.x0, y: zone.y0}),
                        pB: convertPixelCoordinatesToCMSpace({x: zone.x1, y: zone.y0}),
                        pC: convertPixelCoordinatesToCMSpace({x: zone.x1, y: zone.y1}),
                        pD: convertPixelCoordinatesToCMSpace({x: zone.x0, y: zone.y1}),
                    },
                };
            }),
            iterations: iterationCount,
        };
    };
    const apiRequest = useApiRequest(() => {
        return didAddZones ? zoneCleanRequest(parameters()) : undefined;
    }, didAddZones && properties !== undefined);

    if (properties === undefined) {
        return isError ?
            <ActionBarError what="zone" onRetry={() => {
                void refetch();
            }}/> :
            <ActionBarLoading/>;
    }

    const atLimit = zones.length >= properties.zoneCount.max;

    return (
        <>
            <ActionBar hint={didAddZones && !canStart ? "Cannot start zone cleaning while the robot is busy" : undefined}>
                {didAddZones && <CapsuleButton icon="close" disabled={isPending} onClick={onClear}>Clear</CapsuleButton>}
                {properties.iterationCount.max > 1 && (
                    <IterationStepper value={iterationCount} max={properties.iterationCount.max} onChange={setIterationCount}/>
                )}
                <CapsuleButton
                    disabled={atLimit || isPending}
                    onClick={() => {
                        if (!atLimit) {
                            onAdd();
                        }
                    }}
                >
                    Add zone
                </CapsuleButton>
                <ApiRequestButton request={apiRequest}/>
                <CapsuleButton
                    {...apiRequest.pressHandlers}
                    variant="primary"
                    icon="play"
                    loading={isPending}
                    disabled={!didAddZones || !canStart}
                    onClick={event => {
                        if (!apiRequest.isLongPressClick(event)) {
                            cleanZones(parameters());
                        }
                    }}
                >
                    {didAddZones ? `Clean ${plural(zones.length, "zone", "zones")}` : "Add a zone first"}
                </CapsuleButton>
            </ActionBar>
            {apiRequest.sheet}
        </>
    );
};

export default ZoneActions;
