import {
    useHTTPBasicAuthConfigurationQuery,
    useMQTTConfigurationQuery,
    useMQTTStatusQuery,
    useNetworkAdvertisementConfigurationQuery,
    useNTPClientStatusQuery,
    useWifiStatusQuery,
} from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { Link } from "react-router-dom";
import { Icon, PageHeader } from "../components";
import { cx } from "../components/cx";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./connectivity.module.css";
import overviewStyles from "./ConnectivityPage.module.css";
import { mqttStateLabel, mqttStateTone } from "./mqtt/mqttForm";
import { ntpStateTitle, ntpStateTone } from "./ntp/ntpForm";
import { StatusTone } from "./Section";
import { wifiStateLabel } from "./wifi/wifiForm";

interface Summary {
    text: string;
    tone: StatusTone;
}

const summarize = <T, >(query: { data?: T, isError: boolean }, describe: (data: T) => Summary): Summary | null => {
    if (query.isError) {
        return {text: "Couldn't load", tone: "danger"};
    }

    return query.data !== undefined ? describe(query.data) : null;
};

const enabledSummary = (enabled: boolean): Summary => {
    return enabled ? {text: "Enabled", tone: "ok"} : {text: "Disabled", tone: "neutral"};
};

const AreaTile = ({to, title, description, summary}: {
    to: string,
    title: string,
    description: string,
    summary: Summary | null
}): React.ReactElement => {
    return (
        <Link to={to} className={overviewStyles.tile}>
            <span className={overviewStyles.text}>
                <span className={overviewStyles.title}>{title}</span>
                <span className={overviewStyles.description}>{description}</span>
                <span className={overviewStyles.summary} aria-busy={summary === null || undefined}>
                    {summary === null ? (
                        <span className={overviewStyles.placeholder}/>
                    ) : (
                        <>
                            <span className={cx(styles.dot, summary.tone !== "neutral" && styles[summary.tone])} aria-hidden="true"/>
                            <span>{summary.text}</span>
                        </>
                    )}
                </span>
            </span>
            <Icon name="back" size={18} className={overviewStyles.chevron}/>
        </Link>
    );
};

const WifiTile = (): React.ReactElement => {
    const status = useWifiStatusQuery();

    return (
        <AreaTile
            to="/options/connectivity/wifi"
            title="Wi-Fi Connectivity"
            description="Check connection details and modify the configuration"
            summary={summarize(status, data => ({text: wifiStateLabel(data), tone: data.state === "connected" ? "ok" : "neutral"}))}
        />
    );
};

const MqttTile = (): React.ReactElement => {
    const config = useMQTTConfigurationQuery();
    const status = useMQTTStatusQuery();

    let summary = summarize(config, data => enabledSummary(data.enabled));
    if (config.data?.enabled) {
        summary = summarize(status, data => ({text: mqttStateLabel(data.state), tone: mqttStateTone(data.state)}));
    }

    return (
        <AreaTile
            to="/options/connectivity/mqtt"
            title="MQTT Connectivity"
            description="Connect Valetudo to your MQTT Broker"
            summary={summary}
        />
    );
};

const NtpTile = (): React.ReactElement => {
    const status = useNTPClientStatusQuery();

    return (
        <AreaTile
            to="/options/connectivity/ntp"
            title="NTP Connectivity"
            description="Configure the integrated Network Time Protocol (NTP) client"
            summary={summarize(status, data => ({text: ntpStateTitle(data.state), tone: ntpStateTone(data.state)}))}
        />
    );
};

const NetworkAdvertisementTile = (): React.ReactElement => {
    const config = useNetworkAdvertisementConfigurationQuery();

    return (
        <AreaTile
            to="/options/connectivity/networkadvertisement"
            title="Network Advertisement"
            description="Control Bonjour/mDNS and SSDP/UPnP discoverability"
            summary={summarize(config, data => enabledSummary(data.enabled))}
        />
    );
};

const AuthTile = (): React.ReactElement => {
    const config = useHTTPBasicAuthConfigurationQuery();

    return (
        <AreaTile
            to="/options/connectivity/auth"
            title="Auth Settings"
            description="Restrict access to Valetudo"
            summary={summarize(config, data => enabledSummary(data.enabled))}
        />
    );
};

const ConnectivityPage = (): React.ReactElement => {
    const [wifiConfigurationSupported] = useCapabilitiesSupported(Capability.WifiConfiguration);

    return (
        <div className={styles.page}>
            <PageHeader
                title="Connectivity options"
                subtitle="Configure how Valetudo and your robot communicate with the outside world"
                back
            />
            <div className={styles.grid}>
                {wifiConfigurationSupported && <WifiTile/>}
                <MqttTile/>
                <NtpTile/>
                <NetworkAdvertisementTile/>
                <AuthTile/>
            </div>
        </div>
    );
};

export default ConnectivityPage;
