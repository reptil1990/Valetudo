import logoUrl from "@classic/assets/icons/valetudo_logo_with_name.svg";
import React from "react";
import { Skeleton } from "../components";
import styles from "./Splash.module.css";

// Shown instead of the app while it is not yet known whether the robot needs provisioning, like the classic ValetudoSplash
export const Splash = (): React.ReactElement => {
    return (
        <div className={styles.screen}>
            <div className={styles.card} role="status" aria-busy="true">
                <img src={logoUrl} alt="Valetudo" className={styles.logo}/>
                <Skeleton height={8} className={styles.progress}/>
                <p className={styles.text}>Connecting to the robot</p>
            </div>
        </div>
    );
};
