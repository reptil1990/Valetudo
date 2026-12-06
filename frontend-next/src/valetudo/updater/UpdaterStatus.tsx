import { useUpdaterCommandMutation } from "@api/hooks";
import { UpdaterState } from "@api/types";
import React from "react";
import { CapsuleButton, ConfirmSheet, Icon, IconName, InfoBox } from "../../components";
import styles from "./Updater.module.css";

type Command = "check" | "download" | "apply";

interface CommandSpec {
    label: string;
    confirmation?: {
        title: string;
        body: React.ReactNode;
        confirmLabel: string;
    };
}

const commands: Record<Command, CommandSpec> = {
    check: {label: "Check for Updates"},
    download: {
        label: "Download Update",
        confirmation: {
            title: "Download Update?",
            body: (
                <>
                    Do you want to download the displayed Valetudo update?<br/>
                    Please make sure to fully read the provided changelog as it may contain breaking changes as well as other relevant information.
                </>
            ),
            confirmLabel: "Download",
        },
    },
    apply: {
        label: "Apply Update",
        confirmation: {
            title: "Apply Update?",
            body: "Do you want to apply the downloaded update? The robot may reboot during this procedure.",
            confirmLabel: "Apply",
        },
    },
};

export const commandFor = (state: UpdaterState): Command | undefined => {
    switch (state.__class) {
        case "ValetudoUpdaterIdleState":
        case "ValetudoUpdaterErrorState":
        case "ValetudoUpdaterNoUpdateRequiredState":
            return "check";
        case "ValetudoUpdaterApprovalPendingState":
            return "download";
        case "ValetudoUpdaterApplyPendingState":
            return "apply";
        default:
            return undefined;
    }
};

const isBusy = (state: UpdaterState): boolean => {
    return state.busy && state.__class !== "ValetudoUpdaterDownloadingState";
};

const iconFor = (state: UpdaterState): IconName | undefined => {
    if (isBusy(state)) {
        return undefined;
    }

    switch (state.__class) {
        case "ValetudoUpdaterNoUpdateRequiredState":
            return "check";
        case "ValetudoUpdaterApplyPendingState":
            return "warning";
        case "ValetudoUpdaterDisabledState":
            return "close";
        case "ValetudoUpdaterIdleState":
        case "ValetudoUpdaterApprovalPendingState":
            return "info";
        default:
            return undefined;
    }
};

const StateText = ({state}: { state: UpdaterState }): React.ReactElement | null => {
    if (isBusy(state)) {
        return <p>The Updater is currently busy</p>;
    }

    switch (state.__class) {
        case "ValetudoUpdaterErrorState":
            return <InfoBox variant="error">{state.message}</InfoBox>;
        case "ValetudoUpdaterDownloadingState":
            return (
                <div className={styles.download}>
                    <p>
                        The Updater is currently downloading version<br/>
                        <span className={styles.version}>{state.version}</span>
                    </p>
                    <progress
                        className={styles.progress}
                        aria-label="Download progress"
                        max={100}
                        value={state.metaData?.progress}
                    />
                </div>
            );
        case "ValetudoUpdaterApprovalPendingState":
            return <p>Valetudo {state.version} is available.</p>;
        case "ValetudoUpdaterIdleState":
            return (
                <p>
                    You are currently running Valetudo {state.currentVersion}.<br/>
                    There may be newer versions of Valetudo available.
                </p>
            );
        case "ValetudoUpdaterApplyPendingState":
            return <p>Successfully downloaded {state.version}</p>;
        case "ValetudoUpdaterDisabledState":
            return <p>The Updater was disabled in the Valetudo config.</p>;
        case "ValetudoUpdaterNoUpdateRequiredState":
            return <p>You are already running the latest version of Valetudo ({state.currentVersion})</p>;
        default:
            return null;
    }
};

const CommandButton = ({command, busy}: { command: Command, busy: boolean }): React.ReactElement => {
    const {mutate: sendCommand, isPending} = useUpdaterCommandMutation();
    const [confirming, setConfirming] = React.useState(false);
    const spec = commands[command];

    return (
        <>
            <CapsuleButton
                variant={command === "check" ? "glass" : "primary"}
                loading={isPending}
                disabled={busy}
                aria-haspopup={spec.confirmation !== undefined ? "dialog" : undefined}
                onClick={() => {
                    if (spec.confirmation !== undefined) {
                        setConfirming(true);
                    } else {
                        sendCommand(command);
                    }
                }}
            >
                {spec.label}
            </CapsuleButton>
            {spec.confirmation !== undefined && (
                <ConfirmSheet
                    open={confirming}
                    title={spec.confirmation.title}
                    body={spec.confirmation.body}
                    confirmLabel={spec.confirmation.confirmLabel}
                    onCancel={() => setConfirming(false)}
                    onConfirm={() => {
                        setConfirming(false);
                        sendCommand(command);
                    }}
                />
            )}
        </>
    );
};

export const UpdaterStatus = ({state}: { state: UpdaterState }): React.ReactElement => {
    const icon = iconFor(state);
    const command = commandFor(state);

    return (
        <>
            <div className={styles.status}>
                {icon !== undefined && (
                    <span className={styles.badge} data-state={state.__class}>
                        <Icon name={icon} size={22}/>
                    </span>
                )}
                {isBusy(state) && <span className={styles.spinner} aria-hidden="true"/>}
                <div className={styles.text}>
                    <StateText state={state}/>
                </div>
            </div>
            {state.__class === "ValetudoUpdaterApplyPendingState" && !state.busy && (
                <p className={styles.warning}>
                    Please keep in mind that each update can require troubleshooting post-update.<br/>
                    Make sure that you&apos;ve thoroughly read the changelog to be aware of possible breaking changes.
                </p>
            )}
            {command !== undefined && (
                <div className={styles.actions}>
                    <CommandButton command={command} busy={state.busy}/>
                </div>
            )}
        </>
    );
};
