import { useCleanSegmentsMutation, useMapSegmentationPropertiesQuery } from "@api/hooks";
import React from "react";
import { CapsuleButton } from "../../components";
import { ActionBar, ActionBarError, ActionBarLoading, IterationStepper, plural, useRobotCanStart } from "./ActionBar";

export interface SegmentActionsProps {
    segments: string[];
    onClear: () => void;
}

const SegmentActions = ({segments, onClear}: SegmentActionsProps): React.ReactElement => {
    const [iterationCount, setIterationCount] = React.useState(1);
    const {data: properties, isError, refetch} = useMapSegmentationPropertiesQuery();
    const {mutate: cleanSegments, isPending} = useCleanSegmentsMutation({onSuccess: onClear});
    const canStart = useRobotCanStart();
    const didSelectSegments = segments.length > 0;

    if (properties === undefined) {
        return isError ?
            <ActionBarError what="room" onRetry={() => {
                void refetch();
            }}/> :
            <ActionBarLoading/>;
    }

    return (
        <ActionBar hint={didSelectSegments && !canStart ? "Cannot start room cleaning while the robot is busy" : undefined}>
            {didSelectSegments && <CapsuleButton icon="close" onClick={onClear}>Clear</CapsuleButton>}
            {properties.iterationCount.max > 1 && (
                <IterationStepper value={iterationCount} max={properties.iterationCount.max} onChange={setIterationCount}/>
            )}
            <CapsuleButton
                variant="primary"
                icon="play"
                loading={isPending}
                disabled={!didSelectSegments || !canStart}
                onClick={() => {
                    cleanSegments({
                        segment_ids: segments,
                        iterations: iterationCount,
                        customOrder: properties.customOrderSupport,
                    });
                }}
            >
                {didSelectSegments ? `Clean ${plural(segments.length, "room", "rooms")}` : "Select rooms"}
            </CapsuleButton>
        </ActionBar>
    );
};

export default SegmentActions;
