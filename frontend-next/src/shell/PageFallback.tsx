import React from "react";
import { Skeleton } from "../components";
import pageStyles from "../pages/Page.module.css";
import styles from "./PageFallback.module.css";

export const PageFallback = (): React.ReactElement => {
    return (
        <div className={pageStyles.page} aria-busy="true">
            <Skeleton height={44} className={styles.title}/>
            <div className={pageStyles.grid}>
                {[0, 1, 2].map(i => <Skeleton key={i} height={140}/>)}
            </div>
        </div>
    );
};
