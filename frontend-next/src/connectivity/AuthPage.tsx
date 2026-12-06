import { useHTTPBasicAuthConfigurationMutation, useHTTPBasicAuthConfigurationQuery } from "@api/hooks";
import { HTTPBasicAuthConfiguration } from "@api/types";
import React from "react";
import { ConfirmSheet, InfoBox, PageHeader, PasswordField, Skeleton, useMasonryGrid } from "../components";
import { authHints, authPayload, enablesAuth, validateAuth } from "./auth/authForm";
import styles from "./connectivity.module.css";
import { Field } from "./form/Field";
import { SaveBar } from "./form/SaveBar";
import { ToggleRow } from "./form/ToggleRow";
import { useSettingsForm } from "./form/useSettingsForm";
import { Section } from "./Section";

const AuthPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: storedConfig, isPending, isError} = useHTTPBasicAuthConfigurationQuery();
    const {mutate: updateConfig, isPending: updating} = useHTTPBasicAuthConfigurationMutation();
    const form = useSettingsForm(storedConfig);
    const config = form.value;
    const [confirming, setConfirming] = React.useState(false);

    const blocking = config && storedConfig ? validateAuth(config, storedConfig) : {};
    const hints = config && storedConfig && form.dirty ? authHints(config, storedConfig) : {};
    const errors = {...hints, ...blocking};

    const save = (next: HTTPBasicAuthConfiguration): void => {
        updateConfig(authPayload(next), {onSuccess: form.reset});
    };

    let body: React.ReactNode;
    if (isError) {
        body = <p className={styles.error}>Error loading HTTP Basic Auth configuration</p>;
    } else if (isPending || !config) {
        body = <Skeleton height={120}/>;
    } else {
        body = (
            <>
                <ToggleRow label="HTTP Basic Auth enabled" checked={config.enabled} onChange={enabled => form.update({...config, enabled: enabled})}/>
                <Field
                    label="Username"
                    value={config.username}
                    disabled={!config.enabled}
                    onChange={value => form.update({...config, username: value})}
                />
                <PasswordField
                    label="Password"
                    value={config.password}
                    disabled={!config.enabled}
                    error={errors.password}
                    onChange={value => form.update({...config, password: value})}
                />
            </>
        );
    }

    return (
        <div className={styles.page}>
            <PageHeader title="Auth settings" back/>
            <div ref={gridRef} className={styles.grid}>
                <Section title="HTTP Basic Auth" busy={isPending && !isError}>{body}</Section>
                <InfoBox variant="info">
                    <div className={styles.infoText}>
                        <p>
                            Valetudo will by default try to block access from public-routable IP addresses
                            for your safety and convenience.
                            <br/>
                            If you want to allow external access to your Valetudo instance, consider using a VPN such as
                            WireGuard or OpenVPN to ensure the safety of your network.
                        </p>
                        <p>
                            If you don&apos;t want to use a VPN, usage of a reverse proxy in front of Valetudo and all of your
                            other IoT and network services (e.g. Home Assistant, Jellyfin) is strongly recommended.
                            A proper Webserver (e.g. nginx, Apache) is engineered and hardened to be public-facing.
                            Additionally, a setup like that provides you with central access logs and the ability to implement a central auth.
                        </p>
                    </div>
                </InfoBox>
            </div>
            {config && storedConfig && (
                <>
                    <SaveBar
                        dirty={form.dirty}
                        valid={Object.keys(blocking).length === 0}
                        saving={updating}
                        onReset={form.reset}
                        onSave={() => {
                            if (enablesAuth(config, storedConfig)) {
                                setConfirming(true);
                            } else {
                                save(config);
                            }
                        }}
                    />
                    <ConfirmSheet
                        open={confirming}
                        title="Enable HTTP Basic Auth?"
                        body={
                            <p>
                                From now on, Valetudo will ask for this username and password.
                                Without them, you will not be able to access Valetudo anymore.
                            </p>
                        }
                        confirmLabel="Yes"
                        onCancel={() => setConfirming(false)}
                        onConfirm={() => {
                            setConfirming(false);
                            save(config);
                        }}
                    />
                </>
            )}
        </div>
    );
};

export default AuthPage;
