import { useGoToMutation } from "@api/hooks";
import GoToTargetClientStructure from "@classic/map/structures/client_structures/GoToTargetClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import React from "react";
import { CapsuleButton } from "../../components";
import { ActionBar, useRobotCanStart } from "./ActionBar";
import { ApiRequestButton, useApiRequest } from "./ApiRequest";
import { goToRequest } from "./integrationRequests";

export interface GoToActionsProps {
    goToTarget: GoToTargetClientStructure | undefined;
    convertPixelCoordinatesToCMSpace: (point: PointCoordinates) => PointCoordinates;
    onClear: () => void;
}

const GoToActions = ({goToTarget, convertPixelCoordinatesToCMSpace, onClear}: GoToActionsProps): React.ReactElement => {
    const {mutate: goTo, isPending} = useGoToMutation({onSuccess: onClear});
    const canStart = useRobotCanStart();

    const target = (): PointCoordinates | undefined => {
        return goToTarget !== undefined ? convertPixelCoordinatesToCMSpace({x: goToTarget.x0, y: goToTarget.y0}) : undefined;
    };
    const apiRequest = useApiRequest(() => {
        const point = target();

        return point !== undefined ? goToRequest(point) : undefined;
    }, goToTarget !== undefined);

    return (
        <>
            <ActionBar hint={canStart ? undefined : "Cannot go to a point while the robot is busy"}>
                {goToTarget !== undefined && <CapsuleButton icon="close" onClick={onClear}>Clear</CapsuleButton>}
                <ApiRequestButton request={apiRequest}/>
                <CapsuleButton
                    {...apiRequest.pressHandlers}
                    variant="primary"
                    icon="play"
                    loading={isPending}
                    disabled={goToTarget === undefined || !canStart}
                    onClick={event => {
                        const point = target();

                        if (!apiRequest.isLongPressClick(event) && point !== undefined) {
                            goTo(point);
                        }
                    }}
                >
                    Go
                </CapsuleButton>
            </ActionBar>
            {apiRequest.sheet}
        </>
    );
};

export default GoToActions;
