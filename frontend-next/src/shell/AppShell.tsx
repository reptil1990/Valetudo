import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Tile } from "../components";
import { cx } from "../components/cx";
import { EventsButton } from "../events/EventsButton";
import styles from "./AppShell.module.css";
import { useCapabilitiesStatus } from "./CapabilitiesProvider";
import { NavigationGuardProvider } from "./NavigationGuard";
import { NavRail } from "./NavRail";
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

    return (
        <NavigationGuardProvider>
            <div className={styles.shell}>
                {isDesktop && <NavRail beforeMore={<EventsButton variant="rail"/>}/>}
                {!isDesktop && <EventsButton variant="floating" className={cx(styles.bell, bellPlacements[pathname])}/>}
                <main className={cx(styles.main, isDesktop ? styles.desktop : styles.phone, !isDesktop && pathname === "/" && styles.roomAbove)}>
                    {status === "error" && (
                        <Tile title="Robot capabilities" state="error" onRetry={retry} className={styles.statusTile}/>
                    )}
                    <Outlet/>
                </main>
                {!isDesktop && <TabBar/>}
                <WelcomeSheet/>
            </div>
        </NavigationGuardProvider>
    );
};
