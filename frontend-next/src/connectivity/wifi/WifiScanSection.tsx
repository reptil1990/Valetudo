import { useWifiScanQuery } from "@api/hooks";
import React from "react";
import { CapsuleButton } from "../../components";
import styles from "../connectivity.module.css";
import { Section } from "../Section";
import { SignalBars } from "./SignalBars";
import wifiStyles from "./wifi.module.css";
import { scanResults, signalLevel } from "./wifiForm";

const SCAN_RESULT_BATCH_SIZE = 5;

// The old provisioning page's scan list: picking a network fills in its SSID
export const WifiScanSection = ({onSelect}: { onSelect: (ssid: string) => void }): React.ReactElement => {
    const {data, isFetching, isError, refetch} = useWifiScanQuery();
    const [limit, setLimit] = React.useState(SCAN_RESULT_BATCH_SIZE);
    const networks = React.useMemo(() => scanResults(data ?? []), [data]);

    return (
        <Section title="Wi-Fi networks" busy={isFetching}>
            {isError && <p className={styles.error}>Error loading Wi-Fi scan results</p>}
            {networks.length > 0 ? (
                <ul className={wifiStyles.list}>
                    {networks.slice(0, limit).map(network => (
                        <li key={network.ssid}>
                            <button type="button" className={wifiStyles.network} onClick={() => onSelect(network.ssid)}>
                                <SignalBars level={network.signal === undefined ? null : signalLevel(network.signal)}/>
                                <span className={wifiStyles.networkText}>
                                    <span className={wifiStyles.networkName}>{network.ssid}</span>
                                    <span className={wifiStyles.networkSignal}>{`${network.signal ?? "unknown"} dBm`}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                !isFetching && <p className={styles.muted}>No Wi-Fi networks found or background network scan still active</p>
            )}
            <div className={wifiStyles.actions}>
                {networks.length > limit && (
                    <CapsuleButton onClick={() => setLimit(limit + SCAN_RESULT_BATCH_SIZE)}>See more results</CapsuleButton>
                )}
                <CapsuleButton
                    icon="retry"
                    loading={isFetching}
                    onClick={() => {
                        refetch().catch(() => {
                            /* intentional */
                        });
                    }}
                >
                    {isFetching ? "Scanning..." : "Press to scan for Wi-Fi networks"}
                </CapsuleButton>
            </div>
        </Section>
    );
};
