import { useCleanSegmentsMutation, useMapSegmentationPropertiesQuery } from "@api/hooks";
import type { MapSegmentationActionRequestParameters } from "@api/types";
import React from "react";
import { CapsuleButton } from "../../components";
import { ActionBar, ActionBarError, ActionBarLoading, IterationStepper, plural, useRobotCanStart } from "./ActionBar";
import { ApiRequestButton, useApiRequest } from "./ApiRequest";
import { segmentCleanRequest } from "./integrationRequests";

export interface SegmentActionsProps {
    segments: string[];
    onClear: () => void;
    /** Inside a tile and without the API button; the start button's long press still shows the request */
    compact?: boolean;
}

const SegmentActions = ({segments, onClear, compact = false}: SegmentActionsProps): React.ReactElement => {
    const [iterationCount, setIterationCount] = React.useState(1);
    const {data: properties, isError, refetch} = useMapSegmentationPropertiesQuery();
    const {mutate: cleanSegments, isPending} = useCleanSegmentsMutation({onSuccess: onClear});
    const canStart = useRobotCanStart();
    const didSelectSegments = segments.length > 0;

    const parameters: MapSegmentationActionRequestParameters | undefined = properties !== undefined && didSelectSegments ? {
        segment_ids: segments,
        iterations: iterationCount,
        customOrder: properties.customOrderSupport,
    } : undefined;
    const apiRequest = useApiRequest(() => {
        return parameters !== undefined ? segmentCleanRequest(parameters) : undefined;
    }, parameters !== undefined);

    if (properties === undefined) {
        return isError ?
            <ActionBarError what="room" inline={compact} onRetry={() => {
                void refetch();
            }}/> :
            <ActionBarLoading inline={compact}/>;
    }

    return (
        <>
            <ActionBar inline={compact} hint={didSelectSegments && !canStart ? "Cannot start room cleaning while the robot is busy" : undefined}>
                {didSelectSegments && <CapsuleButton icon="close" onClick={onClear}>Clear</CapsuleButton>}
                {properties.iterationCount.max > 1 && (
                    <IterationStepper value={iterationCount} max={properties.iterationCount.max} onChange={setIterationCount}/>
                )}
                {!compact && <ApiRequestButton request={apiRequest}/>}
                <CapsuleButton
                    {...apiRequest.pressHandlers}
                    variant="primary"
                    icon="play"
                    loading={isPending}
                    disabled={!didSelectSegments || !canStart}
                    onClick={event => {
                        if (!apiRequest.isLongPressClick(event) && parameters !== undefined) {
                            cleanSegments(parameters);
                        }
                    }}
                >
                    {didSelectSegments ? `Clean ${plural(segments.length, "room", "rooms")}` : "Select rooms"}
                </CapsuleButton>
            </ActionBar>
            {apiRequest.sheet}
        </>
    );
};

export default SegmentActions;
