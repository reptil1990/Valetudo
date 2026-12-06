import { sendHighResolutionManualControlInteraction, sendManualControlInteraction } from "@api/client";
import { ManualControlCommand } from "@api/types";
import React from "react";
import {
    useHighResolutionManualControlInteraction,
    useHighResolutionManualControlStateQuery,
    useManualControlInteraction,
    useManualControlPropertiesQuery,
    useManualControlStateQuery,
} from "@api/hooks";
import { Skeleton, Switch } from "../../components";
import { useToggleSetting } from "../useToggleSetting";
import styles from "./Drive.module.css";
import { DriveControls, InputMode } from "./DriveControls";
import { standardMovementCommand } from "./standardCommand";
import { MovementSender, MovementVector } from "./useMovementSampler";

interface StateQuery {
    data?: { enabled: boolean };
    isPending: boolean;
    isError: boolean;
}

interface Interaction {
    mutate: (interaction: { action: "enable" | "disable" }) => void;
    isPending: boolean;
    variables?: { action: string };
}

interface PanelProps {
    state: StateQuery;
    interaction: Interaction;
    loading: boolean;
    error: boolean;
    highResolution: boolean;
    initialMode: InputMode;
    send: MovementSender;
}

const Panel = ({state, interaction, loading, error, highResolution, initialMode, send}: PanelProps): React.ReactElement => {
    const toggle = useToggleSetting(state, {
        mutate: enable => interaction.mutate({action: enable ? "enable" : "disable"}),
        isPending: interaction.isPending,
        variables: interaction.variables === undefined ? undefined : interaction.variables.action === "enable",
    });

    if (loading) {
        return <Skeleton height={320}/>;
    }

    return (
        <>
            {error && <p className={styles.error}>Error loading manual controls</p>}
            <Switch label="Enable manual control" {...toggle}/>
            <DriveControls
                enabled={!!state.data?.enabled}
                highResolution={highResolution}
                initialMode={initialMode}
                send={send}
            />
        </>
    );
};

const sendVector = async (vector: MovementVector): Promise<void> => {
    await sendHighResolutionManualControlInteraction({action: "move", vector: vector});
};

export const HighResolutionPanel = (): React.ReactElement => {
    const state = useHighResolutionManualControlStateQuery();
    const interaction = useHighResolutionManualControlInteraction();

    return (
        <Panel
            state={state}
            interaction={interaction}
            loading={state.isPending}
            error={state.isError}
            highResolution={true}
            initialMode="joystick"
            send={sendVector}
        />
    );
};

const NO_COMMANDS: ManualControlCommand[] = [];

export const StandardPanel = (): React.ReactElement => {
    const state = useManualControlStateQuery();
    const properties = useManualControlPropertiesQuery();
    const interaction = useManualControlInteraction();
    const supported = properties.data?.supportedMovementCommands ?? NO_COMMANDS;

    const send = React.useCallback(async (vector: MovementVector): Promise<void> => {
        const command = standardMovementCommand(vector, supported);
        if (command !== null) {
            await sendManualControlInteraction({action: "move", movementCommand: command});
        }
    }, [supported]);

    return (
        <Panel
            state={state}
            interaction={interaction}
            loading={state.isPending || properties.isPending}
            error={state.isError || properties.isError}
            highResolution={false}
            initialMode="dpad"
            send={send}
        />
    );
};
