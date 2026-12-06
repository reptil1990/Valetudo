import {
    useDefaultUiMutation,
    useDefaultUiQuery,
    useRestoreDefaultConfigurationMutation,
    useUpdaterConfigurationMutation,
    useUpdaterConfigurationQuery,
    useValetudoCustomizationsMutation,
    useValetudoCustomizationsQuery,
} from "@api/hooks";
import { DefaultUi, UpdaterConfiguration } from "@api/types";
import React from "react";
import { CapsuleButton, ConfirmSheet, SelectSheet, SelectSheetOption, SettingRow, Sheet, TextField } from "../../components";
import styles from "./Options.module.css";

export const RestoreDefaultsRow = (): React.ReactElement => {
    const {mutate: restoreDefaultConfiguration, isPending} = useRestoreDefaultConfigurationMutation();
    const [confirming, setConfirming] = React.useState(false);

    return (
        <>
            <SettingRow
                label="Restore Default Configuration"
                description="This will only affect Valetudo"
                control={
                    <CapsuleButton className={styles.danger} aria-haspopup="dialog" loading={isPending} onClick={() => setConfirming(true)}>
                        Go
                    </CapsuleButton>
                }
            />
            <ConfirmSheet
                open={confirming}
                title="Restore default Valetudo configuration?"
                body="Are you sure that you want to restore the default configuration? This will not affect Wi-Fi settings, Map data etc."
                confirmLabel="Restore"
                destructive
                onCancel={() => setConfirming(false)}
                onConfirm={() => {
                    setConfirming(false);
                    restoreDefaultConfiguration();
                }}
            />
        </>
    );
};

const FRIENDLY_NAME_DESCRIPTION = "Set a custom friendly name for Network Advertisement, MQTT etc.";

const sanitizeFriendlyName = (value: string): string => value.replace(/[^a-zA-Z0-9 -]/g, "").slice(0, 24);

export const FriendlyNameRow = (): React.ReactElement => {
    const {data: customizations, isPending} = useValetudoCustomizationsQuery();
    const {mutate: updateCustomizations, isPending: updating} = useValetudoCustomizationsMutation();
    const [open, setOpen] = React.useState(false);
    const [value, setValue] = React.useState("");
    const friendlyName = customizations?.friendlyName ?? "";

    return (
        <>
            <SettingRow
                label="Custom Friendly Name"
                description={friendlyName !== "" ? friendlyName : FRIENDLY_NAME_DESCRIPTION}
                control={
                    <CapsuleButton
                        aria-haspopup="dialog"
                        loading={isPending || updating}
                        onClick={() => {
                            setValue(friendlyName);
                            setOpen(true);
                        }}
                    >
                        Edit
                    </CapsuleButton>
                }
            />
            <Sheet open={open} onClose={() => setOpen(false)} title="Custom Friendly Name">
                <form
                    className={styles.sheetBody}
                    onSubmit={event => {
                        event.preventDefault();
                        updateCustomizations({friendlyName: value});
                        setOpen(false);
                    }}
                >
                    <p>{FRIENDLY_NAME_DESCRIPTION}</p>
                    <TextField label="Friendly name" value={value} onChange={next => setValue(sanitizeFriendlyName(next))}/>
                    <div className={styles.sheetActions}>
                        <CapsuleButton onClick={() => setOpen(false)}>Cancel</CapsuleButton>
                        <CapsuleButton type="submit" variant="primary" onClick={() => undefined}>Save</CapsuleButton>
                    </div>
                </form>
            </Sheet>
        </>
    );
};

const updateProviders: SelectSheetOption<UpdaterConfiguration["updateProvider"]>[] = [
    {value: "github", label: "Release"},
    {value: "github_nightly", label: "Nightly"},
];

export const UpdateChannelRow = (): React.ReactElement => {
    const {data: configuration, isPending, isError} = useUpdaterConfigurationQuery();
    const {mutate: updateConfiguration, isPending: updating} = useUpdaterConfigurationMutation();
    const [open, setOpen] = React.useState(false);
    const current = updateProviders.find(provider => provider.value === configuration?.updateProvider);

    return (
        <SettingRow
            label="Update Channel"
            description="Select the channel used by the inbuilt updater"
            disabled={isError}
            control={isError ? <span className={styles.error}>Error</span> : (
                <>
                    <CapsuleButton aria-haspopup="dialog" loading={isPending || updating} onClick={() => setOpen(true)}>
                        {current?.label ?? "Select"}
                    </CapsuleButton>
                    <SelectSheet
                        open={open}
                        onClose={() => setOpen(false)}
                        title="Update Channel"
                        options={updateProviders}
                        value={current?.value}
                        onSelect={provider => updateConfiguration({updateProvider: provider})}
                    />
                </>
            )}
        />
    );
};

const defaultUis: SelectSheetOption<DefaultUi>[] = [
    {value: "classic", label: "Classic"},
    {value: "glass", label: "Glass (new)"},
];

export const DefaultUiRow = (): React.ReactElement => {
    const {data: configuration, isPending, isError} = useDefaultUiQuery();
    const {mutate: updateDefaultUi, isPending: updating} = useDefaultUiMutation();
    const [open, setOpen] = React.useState(false);
    const current = defaultUis.find(option => option.value === configuration?.defaultUi);

    return (
        <SettingRow
            label="Default user interface"
            description="Decides which interface opens at the robot's address. The other one stays available at /classic/ or /next/."
            disabled={isError}
            control={isError ? <span className={styles.error}>Error</span> : (
                <>
                    <CapsuleButton aria-haspopup="dialog" loading={isPending || updating} onClick={() => setOpen(true)}>
                        {current?.label ?? "Select"}
                    </CapsuleButton>
                    <SelectSheet
                        open={open}
                        onClose={() => setOpen(false)}
                        title="Default user interface"
                        options={defaultUis}
                        value={current?.value}
                        onSelect={defaultUi => updateDefaultUi({defaultUi: defaultUi})}
                    />
                </>
            )}
        />
    );
};
