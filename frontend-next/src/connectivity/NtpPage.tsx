import { useNTPClientConfigurationMutation, useNTPClientConfigurationQuery, useNTPClientStatusQuery } from "@api/hooks";
import { NTPClientConfiguration } from "@api/types";
import { extractHostFromUrl } from "@classic/utils";
import React from "react";
import { InfoBox, PageHeader, Skeleton, useMasonryGrid } from "../components";
import styles from "./connectivity.module.css";
import { Field } from "./form/Field";
import { numberToInput } from "./form/formUtils";
import { SaveBar } from "./form/SaveBar";
import { ToggleRow } from "./form/ToggleRow";
import { useSettingsForm } from "./form/useSettingsForm";
import {
    hoursToMs,
    msToHours,
    msToSeconds,
    ntpHints,
    ntpPayload,
    ntpStateTitle,
    ntpStateTone,
    secondsToMs,
    validateNtp,
} from "./ntp/ntpForm";
import { RefreshButton } from "./RefreshButton";
import { Section, StatusLine } from "./Section";

const NtpStatusSection = (): React.ReactElement => {
    const {data: status, isPending, isError} = useNTPClientStatusQuery();

    let content: React.ReactNode;
    if (isError) {
        content = <p className={styles.error}>Error loading NTPClient state</p>;
    } else if (isPending || !status) {
        content = <Skeleton height={64}/>;
    } else {
        const state = status.state;

        content = (
            <>
                <StatusLine tone={ntpStateTone(state)} title={ntpStateTitle(state)}>
                    {state.__class === "ValetudoNTPClientErrorState" && <p className={styles.error}>{state.message}</p>}
                    {state.__class === "ValetudoNTPClientSyncedState" && <p>Offset: {state.offset} ms</p>}
                </StatusLine>
                <p className={styles.muted}>Current robot time: {status.robotTime}</p>
            </>
        );
    }

    return <Section title="Status" busy={isPending && !isError}>{content}</Section>;
};

const NtpConfigSection = ({config, stored, onChange}: {
    config: NTPClientConfiguration,
    stored: NTPClientConfiguration,
    onChange: (config: NTPClientConfiguration) => void
}): React.ReactElement => {
    const errors = {...ntpHints(config), ...validateNtp(config, stored)};
    const disabled = !config.enabled;

    return (
        <Section title="Configuration">
            <ToggleRow label="NTP enabled" checked={config.enabled} onChange={enabled => onChange({...config, enabled: enabled})}/>
            <Field
                label="Server"
                value={config.server}
                disabled={disabled}
                error={errors.server}
                onChange={value => onChange({...config, server: extractHostFromUrl(value)})}
            />
            <Field
                label="Port"
                type="number"
                min={1}
                max={65535}
                value={numberToInput(config.port)}
                disabled={disabled}
                error={errors.port}
                onChange={value => onChange({...config, port: parseInt(value)})}
            />
            <Field
                label="Interval (hours)"
                type="number"
                min={1}
                max={24}
                value={msToHours(config.interval)}
                disabled={disabled}
                error={errors.interval}
                onChange={value => onChange({...config, interval: hoursToMs(value)})}
            />
            <Field
                label="Timeout (seconds)"
                type="number"
                min={5}
                max={60}
                value={msToSeconds(config.timeout)}
                disabled={disabled}
                error={errors.timeout}
                onChange={value => onChange({...config, timeout: secondsToMs(value)})}
            />
        </Section>
    );
};

const NtpPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: storedConfig, isPending, isError} = useNTPClientConfigurationQuery();
    const {isFetching: statusFetching, refetch: refetchStatus} = useNTPClientStatusQuery();
    const {mutate: updateConfig, isPending: updating} = useNTPClientConfigurationMutation();
    const form = useSettingsForm(storedConfig);
    const config = form.value;

    let body: React.ReactNode;
    if (isError) {
        body = <Section title="Configuration"><p className={styles.error}>Error loading NTP Client configuration</p></Section>;
    } else if (isPending || !config || !storedConfig) {
        body = <Section title="Configuration" busy><Skeleton height={160}/></Section>;
    } else {
        body = <NtpConfigSection config={config} stored={storedConfig} onChange={form.update}/>;
    }

    return (
        <div className={styles.page}>
            <PageHeader
                title="NTP connectivity"
                back
                actions={<RefreshButton fetching={statusFetching} onRefresh={refetchStatus}/>}
            />
            <div ref={gridRef} className={styles.grid}>
                <NtpStatusSection/>
                {body}
                <InfoBox variant="info">
                    <p>
                        Valetudo needs a synchronized clock for timers to work and the log timestamps to make sense.
                        Additionally, anything using TLS (e.g. the inbuilt Updater) also requires the correct current time to work.
                    </p>
                </InfoBox>
            </div>
            {config && storedConfig && (
                <SaveBar
                    dirty={form.dirty}
                    valid={Object.keys(validateNtp(config, storedConfig)).length === 0}
                    saving={updating}
                    onReset={form.reset}
                    onSave={() => {
                        updateConfig(ntpPayload(config), {onSuccess: form.reset});
                    }}
                />
            )}
        </div>
    );
};

export default NtpPage;
