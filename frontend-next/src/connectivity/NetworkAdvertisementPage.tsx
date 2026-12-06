import {
    useNetworkAdvertisementConfigurationMutation,
    useNetworkAdvertisementConfigurationQuery,
    useNetworkAdvertisementPropertiesQuery,
} from "@api/hooks";
import React from "react";
import { InfoBox, PageHeader, Skeleton, useMasonryGrid } from "../components";
import styles from "./connectivity.module.css";
import { Field } from "./form/Field";
import { SaveBar } from "./form/SaveBar";
import { ToggleRow } from "./form/ToggleRow";
import { useSettingsForm } from "./form/useSettingsForm";
import { Section } from "./Section";

const NetworkAdvertisementPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: storedConfig, isPending, isError} = useNetworkAdvertisementConfigurationQuery();
    const {data: properties, isPending: propertiesPending, isError: propertiesError} = useNetworkAdvertisementPropertiesQuery();
    const {mutate: updateConfig, isPending: updating} = useNetworkAdvertisementConfigurationMutation();
    const form = useSettingsForm(storedConfig);
    const config = form.value;

    let body: React.ReactNode;
    if (isError || propertiesError) {
        body = <p className={styles.error}>Error loading Network Advertisement configuration</p>;
    } else if (isPending || propertiesPending || !config) {
        body = <Skeleton height={120}/>;
    } else {
        body = (
            <>
                <ToggleRow
                    label="Network Advertisement enabled"
                    checked={config.enabled}
                    onChange={enabled => form.update({enabled: enabled})}
                />
                <Field label="Zeroconf Hostname" value={properties?.zeroconfHostname ?? ""} readOnly onChange={() => undefined}/>
            </>
        );
    }

    return (
        <div className={styles.page}>
            <PageHeader title="Network advertisement" back/>
            <div ref={gridRef} className={styles.grid}>
                <Section title="Configuration" busy={(isPending || propertiesPending) && !isError && !propertiesError}>{body}</Section>
                <InfoBox variant="info">
                    <div className={styles.infoText}>
                        <p>
                            To allow quick autodiscovery by the companion apps, Valetudo advertises its presence on your
                            local network using mDNS/Bonjour and SSDP/UPnP.
                            It is not recommended to disable this feature, as it will break those companion apps.
                        </p>
                        <p>
                            One common pitfall of these &quot;it just works&quot; technologies is that they&apos;re incredibly hard to debug
                            the moment they don&apos;t anymore. They&apos;re using Multicast broadcasts, which, by-default, cannot traverse
                            subnet boundaries. It is also a networking feature obscure enough to still sometimes be broken
                            by bad Wi-Fi driver or OS updates, misconfiguration or just broken hardware in general.<br/>
                            They are, however, optional, as you just need to know the IP of the robot to talk with Valetudo.
                            You can get that from your router&apos;s webinterface and then e.g., create a browser bookmark for it.
                        </p>
                    </div>
                </InfoBox>
            </div>
            {config && (
                <SaveBar
                    dirty={form.dirty}
                    valid
                    saving={updating}
                    onReset={form.reset}
                    onSave={() => {
                        updateConfig({enabled: config.enabled}, {onSuccess: form.reset});
                    }}
                />
            )}
        </div>
    );
};

export default NetworkAdvertisementPage;
