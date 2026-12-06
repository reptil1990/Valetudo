import { fetchValetudoInformation, fetchWifiStatus } from "@api/client";
import { Capability } from "@api/types";
import { useQuery } from "@tanstack/react-query";
import React from "react";
import { useCapabilitiesStatus, useCapabilitiesSupported } from "./CapabilitiesProvider";
import { PageFallback } from "./PageFallback";
import { Splash } from "./Splash";

const ProvisioningPage = React.lazy(() => import("../provisioning/ProvisioningPage"));

type Decision = "pending" | "provisioning" | "app";

/*
 * The check of the classic frontend/src/RouterChoice.tsx: an embedded Valetudo with Wi-Fi configuration whose robot
 * reports "not_connected" is provisioned first; once it was seen connected, it stays in the app.
 * Until the answers are in, only a splash renders, so neither the dashboard nor the shell fire requests on a robot
 * that turns out to need provisioning. A failed request decides for the app, as in the classic UI.
 */
export const ProvisioningGate = ({children}: { children: React.ReactNode }): React.ReactElement => {
    const {status} = useCapabilitiesStatus();
    const [wifiConfigurationSupported] = useCapabilitiesSupported(Capability.WifiConfiguration);
    const [provisioningBypassed, setProvisioningBypassed] = React.useState(false);
    const settledDecision = React.useRef<Decision | null>(null);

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

    /*
     * Once decided, a request going back to pending must not unmount the app: a page observing a failed query
     * refetches it on mount, which would otherwise swap the app and the splash forever
     */
    if (decision === "pending") {
        if (settledDecision.current === null) {
            return <Splash/>;
        }
        decision = settledDecision.current;
    }
    settledDecision.current = decision;

    if (decision === "provisioning") {
        return (
            <React.Suspense fallback={<PageFallback/>}>
                <ProvisioningPage/>
            </React.Suspense>
        );
    }

    return <>{children}</>;
};
