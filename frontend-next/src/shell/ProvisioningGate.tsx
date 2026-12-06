import { fetchValetudoInformation, fetchWifiStatus } from "@api/client";
import { Capability } from "@api/types";
import { useQuery } from "@tanstack/react-query";
import React from "react";
import { useCapabilitiesStatus, useCapabilitiesSupported } from "./CapabilitiesProvider";
import { PageFallback } from "./PageFallback";

const ProvisioningPage = React.lazy(() => import("../provisioning/ProvisioningPage"));

type Decision = "pending" | "provisioning" | "app";

const DecisionContext = React.createContext<Decision>("app");

// "pending" while it is not yet known whether the robot needs provisioning
export const useProvisioningDecision = (): Decision => {
    return React.useContext(DecisionContext);
};

/*
 * The check of the classic frontend/src/RouterChoice.tsx: an embedded Valetudo with Wi-Fi configuration whose robot
 * reports "not_connected" is provisioned first; once it was seen connected, it stays in the app.
 * Until the answers are in, the app renders (a request that never settles must not hide it), but the shell holds back
 * its own requests, so a robot in AP mode only gets those of the provisioning page.
 */
export const ProvisioningGate = ({children}: { children: React.ReactNode }): React.ReactElement => {
    const {status} = useCapabilitiesStatus();
    const [wifiConfigurationSupported] = useCapabilitiesSupported(Capability.WifiConfiguration);
    const [provisioningBypassed, setProvisioningBypassed] = React.useState(false);

    // Same keys and options as the shared useValetudoInformationQuery and useWifiStatusSuspenseQuery
    const information = useQuery({
        queryKey: ["valetudo_information"],
        queryFn: fetchValetudoInformation,
        staleTime: Infinity,
        enabled: status === "success" && wifiConfigurationSupported,
    });
    const embedded = wifiConfigurationSupported && information.data?.embedded === true;
    const wifi = useQuery({
        queryKey: ["wifi_status"],
        queryFn: fetchWifiStatus,
        staleTime: Infinity,
        enabled: embedded,
    });

    React.useEffect(() => {
        if (wifi.data?.state === "connected") {
            setProvisioningBypassed(true);
        }
    }, [wifi.data]);

    let decision: Decision = "app";
    if (status === "pending") {
        decision = "pending";
    } else if (status === "success" && wifiConfigurationSupported) {
        if (information.isPending) {
            decision = "pending";
        } else if (embedded) {
            if (wifi.isPending) {
                decision = "pending";
            } else if (!provisioningBypassed && wifi.data?.state === "not_connected") {
                decision = "provisioning";
            }
        }
    }

    if (decision === "provisioning") {
        return (
            <React.Suspense fallback={<PageFallback/>}>
                <ProvisioningPage/>
            </React.Suspense>
        );
    }

    return <DecisionContext.Provider value={decision}>{children}</DecisionContext.Provider>;
};
