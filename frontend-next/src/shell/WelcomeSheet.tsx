import {
    useBasicControlMutation,
    useDismissWelcomeDialogMutation,
    usePersistentMapMutation,
    usePersistentMapQuery,
    useStartMappingPassMutation,
    useValetudoInformationQuery,
} from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { CapsuleButton, ConfirmSheet, SettingRow, Sheet, Switch } from "../components";
import { useToggleSetting } from "../robot/useToggleSetting";
import { useCapabilitiesSupported } from "./CapabilitiesProvider";
import styles from "./WelcomeSheet.module.css";

type Confirmation = "disablePersistentMap" | "mappingPass" | "fullCleanup";

const confirmations: Record<Confirmation, { title: string, body: React.ReactNode, destructive?: boolean }> = {
    disablePersistentMap: {
        title: "Disable persistent maps?",
        body: (
            <>
                Do you really want to disable persistent maps?<br/>
                This will delete the currently stored map.
            </>
        ),
        destructive: true,
    },
    mappingPass: {
        title: "Start mapping pass?",
        body: "Do you really want to start a mapping pass?",
    },
    fullCleanup: {
        title: "Start full cleanup?",
        body: "The robot needs to return to the dock on its own to save the newly created map. Do not interfere with the cleanup or else it won't be saved.",
    },
};

const PersistentMapRow = ({mutation, onDisable}: {
    mutation: ReturnType<typeof usePersistentMapMutation>,
    onDisable: () => void
}): React.ReactElement => {
    const toggle = useToggleSetting(usePersistentMapQuery(), mutation);

    return (
        <SettingRow
            label="Persistent maps"
            description="Store a persistent map"
            disabled={toggle.disabled}
            control={(
                <Switch
                    label="Persistent maps"
                    hideLabel
                    checked={toggle.checked}
                    disabled={toggle.disabled}
                    onChange={enable => {
                        // Disabling deletes the stored map, so it needs a confirmation
                        if (enable) {
                            mutation.mutate(true);
                        } else {
                            onDisable();
                        }
                    }}
                />
            )}
        />
    );
};

// The classic frontend/src/components/WelcomeDialog.tsx, shown while valetudoInformation.welcomeDialogDismissed is false
export const WelcomeSheet = (): React.ReactElement | null => {
    const {data: valetudoInformation} = useValetudoInformationQuery();
    const [hidden, setHidden] = React.useState(false);
    const [confirmation, setConfirmation] = React.useState<Confirmation | null>(null);
    const [basicControlSupported, persistentMapControlSupported, mappingPassSupported] = useCapabilitiesSupported(
        Capability.BasicControl,
        Capability.PersistentMapControl,
        Capability.MappingPass
    );
    const {mutate: dismissWelcomeDialog, isPending: dismissing} = useDismissWelcomeDialogMutation();
    const persistentMapMutation = usePersistentMapMutation();
    const {mutate: startMappingPass, isPending: mappingPassStarting} = useStartMappingPassMutation();
    const {mutate: executeBasicControlCommand, isPending: basicControlExecuting} = useBasicControlMutation();

    if (valetudoInformation === undefined || valetudoInformation.welcomeDialogDismissed || hidden) {
        return null;
    }

    const hide = (): void => {
        setHidden(true);
    };

    const confirm = (): void => {
        switch (confirmation) {
            case "disablePersistentMap":
                persistentMapMutation.mutate(false);
                break;
            case "mappingPass":
                startMappingPass();
                break;
            case "fullCleanup":
                executeBasicControlCommand("start");
                break;
        }
        setConfirmation(null);
    };

    return (
        <>
            {/* Closed while a confirmation is open: two sheets would both trap focus and both close on Escape */}
            <Sheet open={confirmation === null} onClose={hide} title="Welcome to Valetudo">
                <div className={styles.content}>
                    <p>It looks like it might be the first time that you&apos;re using Valetudo on this robot.</p>
                    <p>
                        The first step is usually to let the robot create a new map of your home.
                        Depending on your firmware, the map will allow you to clean specific rooms, add virtual walls and more.
                    </p>
                    <p>
                        There are some variations in the map creation process based on the model of robot.
                        For example, some robots might require you to enable map persistence first, whereas others might offer a dedicated Mapping Pass.
                    </p>
                    <div>
                        <p>For the initial mapping, please ensure that:</p>
                        <ul className={styles.list}>
                            <li>the robot is docked</li>
                            <li>all relevant doors are open</li>
                            <li>there are no loose cables lying around</li>
                            <li>all areas you don&apos;t want it to go are blocked off</li>
                        </ul>
                        <p>With that done, here&apos;s what you&apos;ll need to let your robot create a new map:</p>
                    </div>
                    {(persistentMapControlSupported || mappingPassSupported || basicControlSupported) && (
                        <div className={styles.rows}>
                            {persistentMapControlSupported && (
                                <PersistentMapRow
                                    mutation={persistentMapMutation}
                                    onDisable={() => {
                                        setConfirmation("disablePersistentMap");
                                    }}
                                />
                            )}
                            {mappingPassSupported && (
                                <SettingRow
                                    label="Mapping Pass"
                                    description="Create a new map"
                                    control={(
                                        <CapsuleButton
                                            loading={mappingPassStarting}
                                            onClick={() => {
                                                setConfirmation("mappingPass");
                                            }}
                                        >
                                            Go
                                        </CapsuleButton>
                                    )}
                                />
                            )}
                            {basicControlSupported && !mappingPassSupported && (
                                <SettingRow
                                    label="Full Cleanup"
                                    description="Create a new map"
                                    control={(
                                        <CapsuleButton
                                            loading={basicControlExecuting}
                                            onClick={() => {
                                                setConfirmation("fullCleanup");
                                            }}
                                        >
                                            Go
                                        </CapsuleButton>
                                    )}
                                />
                            )}
                        </div>
                    )}
                    <p>
                        While watching your robot zip around, you might want to <a href="https://github.com/sponsors/Hypfer" target="_blank" rel="noopener noreferrer">consider donating</a>.
                        If you&apos;d rather decide later, the donation link can also be found hiding unobtrusively at the bottom of the sidebar menu.
                    </p>
                    <p>Now, please enjoy your cloud-free robot :)</p>
                </div>
                <div className={styles.actions}>
                    <CapsuleButton onClick={hide}>Hide</CapsuleButton>
                    <CapsuleButton
                        loading={dismissing}
                        onClick={() => {
                            dismissWelcomeDialog();
                        }}
                    >
                        Do not show again
                    </CapsuleButton>
                </div>
            </Sheet>
            {confirmation !== null && (
                <ConfirmSheet
                    open
                    title={confirmations[confirmation].title}
                    body={confirmations[confirmation].body}
                    confirmLabel="Yes"
                    destructive={confirmations[confirmation].destructive}
                    onConfirm={confirm}
                    onCancel={() => {
                        setConfirmation(null);
                    }}
                />
            )}
        </>
    );
};
