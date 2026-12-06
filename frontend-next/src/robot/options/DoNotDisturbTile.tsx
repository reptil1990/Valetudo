import { useDoNotDisturbConfigurationMutation, useDoNotDisturbConfigurationQuery } from "@api/hooks";
import { DoNotDisturbConfiguration } from "@api/types";
import { DoNotDisturbHelp } from "@classic/robot/capabilities/res/DoNotDisturbHelp";
import React from "react";
import { CapsuleButton, Switch, TextField } from "../../components";
import { formatUtcTime, localTimeToUtc, utcToLocalTime } from "./dndTime";
import { HelpButton } from "./HelpButton";
import { OptionGroup } from "./OptionGroup";
import styles from "./options.module.css";

export const DoNotDisturbTile = (): React.ReactElement => {
    const {data: dndConfiguration, isFetching: dndConfigurationFetching, isError: dndConfigurationError} = useDoNotDisturbConfigurationQuery();
    const {mutate: updateDndConfiguration, isPending: dndConfigurationUpdating} = useDoNotDisturbConfigurationMutation();

    const [editConfig, setEditConfig] = React.useState<DoNotDisturbConfiguration | null>(null);
    React.useEffect(() => {
        if (dndConfiguration) {
            setEditConfig({...dndConfiguration, start: {...dndConfiguration.start}, end: {...dndConfiguration.end}});
        }
    }, [dndConfiguration]);

    const setTime = (which: "start" | "end", value: string): void => {
        const time = localTimeToUtc(value);
        if (editConfig && time) {
            setEditConfig({...editConfig, [which]: time});
        }
    };

    const timesDisabled = !editConfig?.enabled;
    const loading = dndConfigurationUpdating || dndConfigurationFetching || !dndConfiguration;

    return (
        <OptionGroup title="Do not disturb" busy={loading && !dndConfigurationError} actions={<HelpButton text={DoNotDisturbHelp}/>}>
            {dndConfigurationError ? (
                <p className={styles.error}>Error loading DND configuration.</p>
            ) : (
                <>
                    <Switch
                        label="Enabled"
                        checked={editConfig?.enabled ?? false}
                        disabled={!editConfig}
                        onChange={enabled => {
                            if (editConfig) {
                                setEditConfig({...editConfig, enabled: enabled});
                            }
                        }}
                    />
                    <div className={styles.timeFields}>
                        <TextField
                            label="Start time"
                            type="time"
                            value={utcToLocalTime(editConfig?.start ?? {hour: 0, minute: 0})}
                            disabled={timesDisabled}
                            onChange={value => setTime("start", value)}
                        />
                        <TextField
                            label="End time"
                            type="time"
                            value={utcToLocalTime(editConfig?.end ?? {hour: 0, minute: 0})}
                            disabled={timesDisabled}
                            onChange={value => setTime("end", value)}
                        />
                    </div>
                    <p className={styles.muted}>UTC: {formatUtcTime(editConfig?.start)} &mdash; {formatUtcTime(editConfig?.end)}</p>
                    <div className={styles.actions}>
                        <CapsuleButton
                            loading={dndConfigurationUpdating}
                            disabled={!editConfig}
                            onClick={() => {
                                if (editConfig) {
                                    updateDndConfiguration(editConfig);
                                }
                            }}
                        >
                            Apply
                        </CapsuleButton>
                    </div>
                </>
            )}
        </OptionGroup>
    );
};
