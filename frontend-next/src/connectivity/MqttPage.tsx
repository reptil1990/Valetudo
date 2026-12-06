import {
    useMQTTConfigurationMutation,
    useMQTTConfigurationQuery,
    useMQTTPropertiesQuery,
    useMQTTStatusQuery,
} from "@api/hooks";
import React from "react";
import { InfoBox, PageHeader, Skeleton, useMasonryGrid } from "../components";
import styles from "./connectivity.module.css";
import { SaveBar } from "./form/SaveBar";
import { useSettingsForm } from "./form/useSettingsForm";
import { MqttStatusSection } from "./mqtt/MqttStatusSection";
import { isMqttModified, mqttHints, mqttPayload, validateMqtt } from "./mqtt/mqttForm";
import { AuthenticationSection, ConnectionSection, CustomizationsSection, ExposedCapabilitiesSection } from "./mqtt/sections";
import { RefreshButton } from "./RefreshButton";
import { Section } from "./Section";

const MqttPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: storedConfig, isPending: configPending, isError: configError} = useMQTTConfigurationQuery();
    const {data: properties, isPending: propertiesPending, isError: propertiesError} = useMQTTPropertiesQuery();
    const {data: status, isPending: statusPending, isError: statusError, isFetching: statusFetching, refetch: refetchStatus} = useMQTTStatusQuery();
    const {mutate: updateConfig, isPending: updating} = useMQTTConfigurationMutation();

    const form = useSettingsForm(storedConfig, isMqttModified);
    const config = form.value;
    const blocking = config ? validateMqtt(config) : {};
    const errors = config ? {...mqttHints(config), ...blocking} : {};

    let body: React.ReactNode;
    if (configError || propertiesError) {
        body = <Section title="Configuration"><p className={styles.error}>Error loading MQTT configuration</p></Section>;
    } else if (configPending || propertiesPending || !config || !properties) {
        body = <Section title="Configuration" busy><Skeleton height={160}/></Section>;
    } else {
        body = (
            <>
                <ConnectionSection config={config} onChange={form.update} errors={errors}/>
                <AuthenticationSection config={config} onChange={form.update} errors={errors}/>
                <CustomizationsSection config={config} onChange={form.update} defaults={properties.defaults}/>
                {properties.optionalExposableCapabilities.length > 0 && (
                    <ExposedCapabilitiesSection config={config} onChange={form.update} capabilities={properties.optionalExposableCapabilities}/>
                )}
                <InfoBox variant="info">
                    <p>
                        Valetudo is developed against and tested with the Mosquitto MQTT broker.<br/>
                        In an ideal world, any broker would work, but in reality, some only implement subsets of the MQTT spec.
                        Thus, if you&apos;re experiencing any issues, try Mosquitto.
                        <br/>
                        Another common issue are incorrectly configured ACLs. Because the MQTT v3 protocol does not provide
                        feedback on ACL failures, Valetudo cannot report these, meaning that things fail silently.
                    </p>
                </InfoBox>
            </>
        );
    }

    return (
        <div className={styles.page}>
            <PageHeader
                title="MQTT connectivity"
                back
                actions={<RefreshButton fetching={statusFetching} onRefresh={refetchStatus}/>}
            />
            <div ref={gridRef} className={styles.grid}>
                <MqttStatusSection status={status} pending={statusPending} error={statusError}/>
                {body}
            </div>
            {config && properties && (
                <SaveBar
                    dirty={form.dirty}
                    valid={Object.keys(blocking).length === 0}
                    saving={updating}
                    onReset={form.reset}
                    onSave={() => {
                        updateConfig(mqttPayload(config), {onSuccess: form.reset});
                    }}
                />
            )}
        </div>
    );
};

export default MqttPage;
