import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Tile } from "../components";
import { cx } from "../components/cx";
import { EventsButton } from "../events/EventsButton";
import styles from "./AppShell.module.css";
import { useCapabilitiesStatus } from "./CapabilitiesProvider";
import { NavigationGuardProvider } from "./NavigationGuard";
import { NavRail } from "./NavRail";
import { useProvisioningDecision } from "./ProvisioningGate";
import { TabBar } from "./TabBar";
import { useIsDesktop } from "./useIsDesktop";
import { WelcomeSheet } from "./WelcomeSheet";

// The full-screen map pages bring their own floating controls at the top right; the phone bell goes below them
const bellPlacements: Record<string, string> = {
    "/map": styles.bellBelowMapToolbar,
    "/map/edit": styles.bellBelowEditBar,
};

export const AppShell = (): React.ReactElement => {
    const isDesktop = useIsDesktop();
    const {status, retry} = useCapabilitiesStatus();
    const {pathname} = useLocation();
    // The events and the welcome sheet wait until it is clear that the robot does not need provisioning
    const decided = useProvisioningDecision() === "app";

    let content: React.ReactNode;
    if (status === "pending") {
        content = <Tile title="Connecting to the robot" state="loading" className={styles.statusTile}/>;
    } else {
        content = (
            <>
                {status === "error" && (
                    <Tile title="Robot capabilities" state="error" onRetry={retry} className={styles.statusTile}/>
                )}
                <Outlet/>
            </>
        );
    }

    return (
        <NavigationGuardProvider>
            <div className={styles.shell}>
                {isDesktop && <NavRail beforeMore={decided && <EventsButton variant="rail"/>}/>}
                {!isDesktop && decided && (
                    <EventsButton variant="floating" className={cx(styles.bell, bellPlacements[pathname])}/>
                )}
                <main className={cx(styles.main, isDesktop ? styles.desktop : styles.phone, !isDesktop && pathname === "/" && styles.roomAbove)}>
                    {content}
                </main>
                {!isDesktop && <TabBar/>}
                {decided && <WelcomeSheet/>}
            </div>
        </NavigationGuardProvider>
    );
};
