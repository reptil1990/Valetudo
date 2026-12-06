import { useWifiConfigurationMutation, useWifiConfigurationPropertiesQuery, useWifiStatusQuery } from "@api/hooks";
import { Capability, WifiStatus } from "@api/types";
import React from "react";
import { CapsuleButton, ConfirmSheet, InfoBox, PageHeader, PasswordField, Sheet, Skeleton, useMasonryGrid } from "../components";
import { useCapabilitiesStatus, useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./connectivity.module.css";
import { Field } from "./form/Field";
import { SaveBar } from "./form/SaveBar";
import { useSettingsForm } from "./form/useSettingsForm";
import { RefreshButton } from "./RefreshButton";
import { Section } from "./Section";
import { SignalBars } from "./wifi/SignalBars";
import wifiStyles from "./wifi/wifi.module.css";
import { emptyWifiDraft, signalLevel, validateWifi, wifiPayload, wifiStateLabel } from "./wifi/wifiForm";
import { WifiScanSection } from "./wifi/WifiScanSection";

const WifiStatusSection = ({status}: { status: WifiStatus }): React.ReactElement => {
    let level: 0 | 1 | 2 | 3 | 4 | null = 0;
    if (status.state === "connected") {
        level = signalLevel(status.details.signal);
    } else if (status.state === "not_connected") {
        level = null;
    }

    return (
        <Section title="Status">
            <div className={wifiStyles.status}>
                <SignalBars level={level} size={40}/>
                <div className={wifiStyles.statusText}>
                    <p className={wifiStyles.ssid}>{wifiStateLabel(status)}</p>
                    {status.state === "connected" && status.details.signal !== undefined && (
                        <p className={styles.muted}>{status.details.signal} dBm</p>
                    )}
                    {status.state === "connected" && status.details.ips !== undefined && (
                        <p className={wifiStyles.ips}>
                            {status.details.ips.map(ip => <span key={ip}>{ip}</span>)}
                        </p>
                    )}
                </div>
            </div>
        </Section>
    );
};

const ResetHint = (): React.ReactElement => {
    return (
        <InfoBox variant="info">
            <div className={styles.infoText}>
                <p>
                    To connect your robot to a different Wi-Fi network, you need to do a Wi-Fi reset and then configure the new one using Valetudo.
                    For most Xiaomi-ecosystem-style robots, this means pressing and holding the two outer buttons
                    (usually &quot;Home&quot; and &quot;Spot Clean&quot; or &quot;Home&quot; and &quot;Power&quot; if there are just two) until the robot talks to you.
                </p>
                <p>
                    Some supported robots may have dedicated connectivity buttons you need to press and hold.
                    If it is anything more special than that, you will find guidance for your model of robot on the
                    &quot;Supported Robots&quot; page in the docs on <a href="https://valetudo.cloud" target="_blank" rel="noopener noreferrer">valetudo.cloud</a>.<br/>
                    The robot may also have come with a manual by the vendor, which might contain guidance.
                </p>
                <p>
                    <strong>Note:</strong><br/>
                    Don&apos;t be confused by buttons labelled &quot;Reset&quot; close to a Wi-Fi LED.<br/>
                    Proximity does not mean that they&apos;re related. Instead, they usually factory-reset the machine, which is not what you want.
                </p>
            </div>
        </InfoBox>
    );
};

const WifiConfiguration = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: status, isPending: statusPending, isError: statusError, isFetching: statusFetching, refetch: refetchStatus} = useWifiStatusQuery();
    const {data: properties, isPending: propertiesPending, isError: propertiesError} = useWifiConfigurationPropertiesQuery();
    const [scanSupported] = useCapabilitiesSupported(Capability.WifiScan);
    const [confirming, setConfirming] = React.useState(false);
    const [applying, setApplying] = React.useState(false);

    const form = useSettingsForm(emptyWifiDraft);
    const draft = form.value ?? emptyWifiDraft;

    const {mutate: updateConfiguration, isPending: updating} = useWifiConfigurationMutation({
        onSuccess: () => {
            form.reset();
            setApplying(true);
        },
    });

    let content: React.ReactNode;
    if (statusError || propertiesError) {
        content = <Section title="Status"><p className={styles.error}>Error loading Wi-Fi Status</p></Section>;
    } else if (statusPending || propertiesPending || !status || !properties) {
        content = <Section title="Status" busy><Skeleton height={64}/></Section>;
    } else if (!properties.provisionedReconfigurationSupported) {
        content = (
            <>
                <WifiStatusSection status={status}/>
                <ResetHint/>
            </>
        );
    } else {
        content = (
            <>
                <WifiStatusSection status={status}/>
                <Section title="Change Wi-Fi configuration">
                    <Field label="SSID/Wi-Fi name" value={draft.ssid} onChange={ssid => form.update({...draft, ssid: ssid})}/>
                    <PasswordField label="PSK/Password" value={draft.password} onChange={password => form.update({...draft, password: password})}/>
                </Section>
                {scanSupported && <WifiScanSection onSelect={ssid => form.update({...draft, ssid: ssid})}/>}
            </>
        );
    }

    return (
        <div className={styles.page}>
            <PageHeader
                title="Wi-Fi connectivity"
                back
                actions={<RefreshButton fetching={statusFetching} onRefresh={refetchStatus}/>}
            />
            <div ref={gridRef} className={styles.grid}>{content}</div>
            {properties?.provisionedReconfigurationSupported && !statusError && !propertiesError && (
                <SaveBar
                    dirty={form.dirty}
                    valid={validateWifi(draft)}
                    saving={updating}
                    onReset={form.reset}
                    onSave={() => setConfirming(true)}
                />
            )}
            <ConfirmSheet
                open={confirming}
                title="Apply new Wi-Fi configuration?"
                body={
                    <div className={wifiStyles.sheetText}>
                        <p>Are you sure you want to apply the new Wifi settings?</p>
                        <p>
                            <strong>Hint:</strong><br/>
                            You can always revert back to the integrated Wifi Hotspot.
                            Check the documentation supplied with your robot for instructions on how to do so.
                        </p>
                    </div>
                }
                confirmLabel="Yes"
                onCancel={() => setConfirming(false)}
                onConfirm={() => {
                    setConfirming(false);
                    updateConfiguration(wifiPayload(draft));
                }}
            />
            <Sheet
                open={applying}
                title="New Wifi configuration is applying"
                onClose={() => window.location.reload()}
            >
                <p>
                    After pressing OK the page will refresh. However, you will most likely need to change the
                    URL since the robot will connect to a new Wifi.
                </p>
                <div className={wifiStyles.sheetButtons}>
                    <CapsuleButton variant="primary" onClick={() => window.location.reload()}>OK</CapsuleButton>
                </div>
            </Sheet>
        </div>
    );
};

const WifiPage = (): React.ReactElement => {
    const [supported] = useCapabilitiesSupported(Capability.WifiConfiguration);
    const {status} = useCapabilitiesStatus();

    if (!supported) {
        return (
            <div className={styles.page}>
                <PageHeader title="Wi-Fi connectivity" back/>
                <div className={styles.grid}>
                    {status === "pending" ? (
                        <Section title="Status" busy><Skeleton height={64}/></Section>
                    ) : (
                        <Section title="Wi-Fi">
                            <p>This robot does not support Wi-Fi configuration.</p>
                        </Section>
                    )}
                </div>
            </div>
        );
    }

    return <WifiConfiguration/>;
};

export default WifiPage;
