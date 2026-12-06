import {
    useMapResetMutation,
    usePersistentMapMutation,
    usePersistentMapQuery,
    useRobotMapQuery,
    useStartMappingPassMutation,
    useValetudoEventsInteraction,
    useValetudoEventsQuery,
    useValetudoInformationQuery,
} from "@api/hooks";
import React from "react";
import { CapsuleButton, ConfirmSheet, SettingRow, Switch } from "../components";
import { useToggleSetting } from "../robot/useToggleSetting";
import styles from "./MapOptions.module.css";

export const PersistentMapRow = (): React.ReactElement => {
    const query = usePersistentMapQuery();
    const toggle = useToggleSetting(query, usePersistentMapMutation());
    const [confirming, setConfirming] = React.useState(false);

    return (
        <>
            <SettingRow
                label="Persistent maps"
                description="Store a persistent map"
                disabled={query.isError}
                control={query.isError ? <span className={styles.error}>Error</span> : (
                    <Switch
                        label="Persistent maps"
                        hideLabel
                        checked={toggle.checked}
                        disabled={toggle.disabled}
                        onChange={enable => {
                            // Disabling deletes the stored map and therefore needs a confirmation
                            if (enable) {
                                toggle.onChange(true);
                            } else {
                                setConfirming(true);
                            }
                        }}
                    />
                )}
            />
            <ConfirmSheet
                open={confirming}
                title="Disable persistent maps?"
                body={(
                    <>
                        Do you really want to disable persistent maps?<br/>
                        This will delete the currently stored map.
                    </>
                )}
                confirmLabel="Disable"
                destructive
                onConfirm={() => {
                    setConfirming(false);
                    toggle.onChange(false);
                }}
                onCancel={() => setConfirming(false)}
            />
        </>
    );
};

interface ConfirmedActionRowProps {
    label: string;
    description: string;
    confirmTitle: string;
    confirmBody: string;
    confirmLabel: string;
    destructive?: boolean;
    useMutation: () => { mutate: () => void, isPending: boolean };
}

const ConfirmedActionRow = ({
    label,
    description,
    confirmTitle,
    confirmBody,
    confirmLabel,
    destructive = false,
    useMutation,
}: ConfirmedActionRowProps): React.ReactElement => {
    const {mutate, isPending} = useMutation();
    const [confirming, setConfirming] = React.useState(false);

    return (
        <>
            <SettingRow
                label={label}
                description={description}
                control={(
                    <CapsuleButton
                        className={destructive ? styles.destructive : undefined}
                        aria-haspopup="dialog"
                        loading={isPending}
                        onClick={() => setConfirming(true)}
                    >
                        Go
                    </CapsuleButton>
                )}
            />
            <ConfirmSheet
                open={confirming}
                title={confirmTitle}
                body={confirmBody}
                confirmLabel={confirmLabel}
                destructive={destructive}
                onConfirm={() => {
                    setConfirming(false);
                    mutate();
                }}
                onCancel={() => setConfirming(false)}
            />
        </>
    );
};

const useMappingPass = (): { mutate: () => void, isPending: boolean } => {
    const {mutate, isPending} = useStartMappingPassMutation();

    return {mutate: () => mutate(), isPending: isPending};
};

const useMapReset = (): { mutate: () => void, isPending: boolean } => {
    const {mutate, isPending} = useMapResetMutation();

    return {mutate: () => mutate(), isPending: isPending};
};

export const MappingPassRow = (): React.ReactElement => {
    return (
        <ConfirmedActionRow
            label="Mapping Pass"
            description="Create a new map"
            confirmTitle="Start mapping pass?"
            confirmBody="Do you really want to start a mapping pass?"
            confirmLabel="Start"
            useMutation={useMappingPass}
        />
    );
};

export const MapResetRow = (): React.ReactElement => {
    return (
        <ConfirmedActionRow
            label="Map Reset"
            description="Delete the current map"
            confirmTitle="Reset map?"
            confirmBody="Do you really want to reset the map?"
            confirmLabel="Reset"
            destructive
            useMutation={useMapReset}
        />
    );
};

export const MapExportRow = (): React.ReactElement => {
    const {data: valetudoInformation, isPending: valetudoInformationPending} = useValetudoInformationQuery();
    const {data: mapData, isPending: mapPending} = useRobotMapQuery();

    return (
        <SettingRow
            label="Export ValetudoMap"
            description="Download a ValetudoMap data export to use with other tools"
            control={(
                <CapsuleButton
                    loading={valetudoInformationPending || mapPending}
                    onClick={() => {
                        if (valetudoInformation === undefined || mapData === undefined) {
                            return;
                        }

                        const timestamp = new Date().toISOString().replaceAll(":", "-").split(".")[0];
                        const mapExportBlob = new Blob([JSON.stringify(mapData, null, 2)], {type: "application/json"});
                        const linkElement = document.createElement("a");

                        linkElement.href = URL.createObjectURL(mapExportBlob);
                        linkElement.download = `ValetudoMapExport-${valetudoInformation.systemId}-${timestamp}.json`;
                        linkElement.click();
                    }}
                >
                    Go
                </CapsuleButton>
            )}
        />
    );
};

// The classic UI answers this event in its notification list; this UI has none, so the map options ask instead
export const PendingMapChangeTile = (): React.ReactElement | null => {
    const {data: events} = useValetudoEventsQuery();
    const {mutate: interact, isPending} = useValetudoEventsInteraction();
    const titleId = React.useId();

    const event = events?.find(e => {
        return e.__class === "PendingMapChangeValetudoEvent" && !e.processed;
    });

    if (event === undefined) {
        return null;
    }

    return (
        <section aria-labelledby={titleId} className={styles.pending}>
            <h2 id={titleId} className={styles.pendingTitle}>Pending map change</h2>
            <p className={styles.muted}>{new Date(event.timestamp).toLocaleString()}</p>
            <p>A map change is pending. Do you want to accept the new map?</p>
            <div className={styles.pendingActions}>
                <CapsuleButton
                    variant="primary"
                    disabled={isPending}
                    onClick={() => interact({id: event.id, interaction: {interaction: "yes"}})}
                >
                    Yes
                </CapsuleButton>
                <CapsuleButton
                    className={styles.destructive}
                    disabled={isPending}
                    onClick={() => interact({id: event.id, interaction: {interaction: "no"}})}
                >
                    No
                </CapsuleButton>
            </div>
        </section>
    );
};
