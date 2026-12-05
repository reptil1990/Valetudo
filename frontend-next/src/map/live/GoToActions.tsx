import { useGoToMutation } from "@api/hooks";
import GoToTargetClientStructure from "@classic/map/structures/client_structures/GoToTargetClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import React from "react";
import { CapsuleButton } from "../../components";
import { ActionBar, useRobotCanStart } from "./ActionBar";

export interface GoToActionsProps {
    goToTarget: GoToTargetClientStructure | undefined;
    convertPixelCoordinatesToCMSpace: (point: PointCoordinates) => PointCoordinates;
    onClear: () => void;
}

const GoToActions = ({goToTarget, convertPixelCoordinatesToCMSpace, onClear}: GoToActionsProps): React.ReactElement => {
    const {mutate: goTo, isPending} = useGoToMutation({onSuccess: onClear});
    const canStart = useRobotCanStart();

    return (
        <ActionBar hint={canStart ? undefined : "Cannot go to a point while the robot is busy"}>
            {goToTarget !== undefined && <CapsuleButton icon="close" onClick={onClear}>Clear</CapsuleButton>}
            <CapsuleButton
                variant="primary"
                icon="play"
                loading={isPending}
                disabled={goToTarget === undefined || !canStart}
                onClick={() => {
                    if (goToTarget !== undefined) {
                        goTo(convertPixelCoordinatesToCMSpace({x: goToTarget.x0, y: goToTarget.y0}));
                    }
                }}
            >
                Go
            </CapsuleButton>
        </ActionBar>
    );
};

export default GoToActions;
