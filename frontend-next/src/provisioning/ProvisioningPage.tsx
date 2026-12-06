import { useRobotInformationQuery, useValetudoVersionQuery, useWifiConfigurationMutation } from "@api/hooks";
import { Capability } from "@api/types";
import logoUrl from "@classic/assets/icons/valetudo_logo_with_name.svg";
import React from "react";
import { CapsuleButton, KeyValueList, PasswordField, Skeleton, TextField, Tile } from "../components";
import { cx } from "../components/cx";
import pageStyles from "../pages/Page.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./ProvisioningPage.module.css";
import { WifiScan } from "./WifiScan";

// Rendered instead of the app while the robot has no Wi-Fi (see shell/ProvisioningGate), so it makes only the classic page's requests
const RobotInformation = (): React.ReactElement => {
    const {data: robotInformation, isPending: robotInformationPending} = useRobotInformationQuery();
    const {data: version, isPending: versionPending} = useValetudoVersionQuery();

    if (robotInformationPending || versionPending) {
        return <Skeleton height={96}/>;
    }

    if (!robotInformation || !version) {
        return <p className={styles.error}>No robot information</p>;
    }

    return (
        <KeyValueList
            items={[
                {label: "Valetudo", value: version.release},
                {label: "Manufacturer", value: robotInformation.manufacturer},
                {label: "Model", value: robotInformation.modelName},
            ]}
        />
    );
};

const ProvisioningPage = (): React.ReactElement => {
    const [wifiScanSupported] = useCapabilitiesSupported(Capability.WifiScan);
    const [newSSID, setNewSSID] = React.useState("");
    const [newPSK, setNewPSK] = React.useState("");
    const [applied, setApplied] = React.useState(false);
    const {mutate: updateWifiConfiguration, isPending: wifiConfigurationUpdating} = useWifiConfigurationMutation({
        onSuccess: () => {
            setApplied(true);
        },
    });

    return (
        <main className={cx(pageStyles.page, styles.screen)}>
            <header className={styles.intro}>
                <h1 className={styles.logoHeading}>
                    <img src={logoUrl} alt="Valetudo" className={styles.logo}/>
                </h1>
                <p>Please join the robot to your Wi-Fi network to start using Valetudo</p>
            </header>
            {applied ? (
                <Tile className={styles.applied}>
                    <div role="status" className={styles.appliedText}>
                        <h2 className={styles.appliedTitle}>Wi-Fi configuration is applying</h2>
                        <p>
                            If you&apos;ve entered your Wi-Fi credentials correctly, the robot should now join your network.<br/>
                            You can now close this page.
                        </p>
                    </div>
                </Tile>
            ) : (
                <div className={cx(pageStyles.grid, styles.cards)}>
                    <Tile title="Robot">
                        <RobotInformation/>
                    </Tile>
                    {wifiScanSupported && (
                        <Tile title="Wi-Fi networks">
                            <WifiScan onSelect={setNewSSID}/>
                        </Tile>
                    )}
                    <Tile title="Wi-Fi credentials">
                        <div className={styles.form}>
                            <TextField label="SSID/Wi-Fi name" value={newSSID} onChange={setNewSSID}/>
                            <PasswordField label="PSK/Password" value={newPSK} onChange={setNewPSK}/>
                            <CapsuleButton
                                variant="primary"
                                className={styles.apply}
                                loading={wifiConfigurationUpdating}
                                disabled={!newSSID || !newPSK}
                                onClick={() => {
                                    updateWifiConfiguration({
                                        ssid: newSSID,
                                        credentials: {
                                            type: "wpa2_psk",
                                            typeSpecificSettings: {
                                                password: newPSK,
                                            },
                                        },
                                    });
                                }}
                            >
                                Apply
                            </CapsuleButton>
                        </div>
                    </Tile>
                </div>
            )}
        </main>
    );
};

export default ProvisioningPage;
