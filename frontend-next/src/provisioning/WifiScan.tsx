import { useWifiScanQuery } from "@api/hooks";
import React from "react";
import { Icon } from "../components";
import styles from "./ProvisioningPage.module.css";
import { SignalIcon } from "./SignalIcon";

const SCAN_RESULT_BATCH_SIZE = 5;

interface FoundNetwork {
    ssid: string;
    signal?: number;
}

export const WifiScan = ({onSelect}: { onSelect: (ssid: string) => void }): React.ReactElement => {
    const {data: scanResult, isFetching, refetch} = useWifiScanQuery();
    const [resultLimit, setResultLimit] = React.useState(SCAN_RESULT_BATCH_SIZE);

    const networks = React.useMemo(() => {
        const bySsid = new Map<string, FoundNetwork>();
        (scanResult ?? []).forEach(network => {
            if (network.details.ssid) {
                bySsid.set(network.details.ssid, {ssid: network.details.ssid, signal: network.details.signal});
            }
        });

        return Array.from(bySsid.values()).sort((a, b) => {
            return (b.signal ?? -999) - (a.signal ?? -999);
        });
    }, [scanResult]);

    return (
        <div className={styles.scan}>
            {networks.length > 0 ? (
                <ul className={styles.networks} aria-label="Wi-Fi networks">
                    {networks.slice(0, resultLimit).map(network => (
                        <li key={network.ssid}>
                            <button
                                type="button"
                                className={styles.network}
                                onClick={() => {
                                    onSelect(network.ssid);
                                }}
                            >
                                <SignalIcon signal={network.signal}/>
                                <span className={styles.ssid}>{network.ssid}</span>
                                <span className={styles.signal}>{`${network.signal ?? "unknown"} dBm`}</span>
                            </button>
                        </li>
                    ))}
                    {networks.length > resultLimit && (
                        <li>
                            <button
                                type="button"
                                className={styles.more}
                                onClick={() => {
                                    setResultLimit(resultLimit + SCAN_RESULT_BATCH_SIZE);
                                }}
                            >
                                See more results
                            </button>
                        </li>
                    )}
                </ul>
            ) : (
                <p className={styles.muted}>No Wi-Fi networks found or background network scan still active</p>
            )}
            <button
                type="button"
                className={styles.network}
                aria-busy={isFetching || undefined}
                onClick={() => {
                    if (!isFetching) {
                        void refetch();
                    }
                }}
            >
                <Icon name="retry" size={22}/>
                <span className={styles.ssid}>{isFetching ? "Scanning..." : "Press to scan for Wi-Fi networks"}</span>
            </button>
        </div>
    );
};
