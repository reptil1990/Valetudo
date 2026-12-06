import { useRobotMapQuery } from "@api/hooks";
import { RobotCoverageMapHelp } from "@classic/map/res/RobotCoverageMapHelp";
import React from "react";
import { CapsuleButton, PageHeader, Skeleton } from "../components";
import type { MapEngine } from "../map/engine/MapEngine";
import InteractiveMap from "../map/InteractiveMap";
import { HelpButton } from "./HelpButton";
import styles from "./FullMap.module.css";

// The classic coverage map: room labels removed, the driven path drawn with a 5 px stroke underneath the regular paths
const showCoverage = (engine: MapEngine): void => {
    engine.setMapContent({segmentLabels: false, coveragePathWidth: 5});
};

const RobotCoveragePage = (): React.ReactElement => {
    const {data: rawMap, isPending, isError, refetch} = useRobotMapQuery();

    let map: React.ReactNode;
    if (isError) {
        map = (
            <div className={styles.message}>
                <p>Error loading map data</p>
                <CapsuleButton icon="retry" onClick={() => {
                    void refetch();
                }}>
                    Retry
                </CapsuleButton>
            </div>
        );
    } else if (rawMap !== undefined) {
        // Pan and zoom only: like the classic page, taps do nothing
        map = <InteractiveMap rawMap={rawMap} onReady={showCoverage} className={styles.map}/>;
    } else if (isPending) {
        map = <Skeleton height="100%" className={styles.loading}/>;
    } else {
        map = <div className={styles.message}><p>No map data</p></div>;
    }

    return (
        <div className={styles.page} aria-busy={(rawMap === undefined && isPending && !isError) || undefined}>
            {map}
            <div className={styles.top}>
                <div className={styles.header}>
                    <PageHeader title="Robot coverage map" back actions={<HelpButton text={RobotCoverageMapHelp}/>}/>
                </div>
            </div>
        </div>
    );
};

export default RobotCoveragePage;
