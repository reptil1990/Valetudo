import React from "react";
import { Outlet } from "react-router-dom";
import { Tile } from "../components";
import { cx } from "../components/cx";
import styles from "./AppShell.module.css";
import { useCapabilitiesStatus } from "./CapabilitiesProvider";
import { NavigationGuardProvider } from "./NavigationGuard";
import { NavRail } from "./NavRail";
import { TabBar } from "./TabBar";
import { useIsDesktop } from "./useIsDesktop";

export const AppShell = (): React.ReactElement => {
    const isDesktop = useIsDesktop();
    const {status, retry} = useCapabilitiesStatus();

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
                {isDesktop && <NavRail/>}
                <main className={cx(styles.main, isDesktop ? styles.desktop : styles.phone)}>
                    {content}
                </main>
                {!isDesktop && <TabBar/>}
            </div>
        </NavigationGuardProvider>
    );
};
