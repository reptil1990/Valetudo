import { useRobotMapQuery } from "@api/hooks";
import React from "react";
import { Icon, Tile } from "../components";
import { cx } from "../components/cx";
import MapView from "../map/MapView";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./dashboard.module.css";

export const MapTile = ({desktop = false}: { desktop?: boolean }): React.ReactElement => {
    // Same query as MapView, so this reads the shared cache
    const {data: rawMap, isError} = useRobotMapQuery();

    if (desktop) {
        return (
            <section className={styles.mapPanel} aria-label="Map">
                <div className={styles.mapHeader}>
                    <span className={styles.mapLabel}>Map</span>
                    <ClassicLink to="/" className={styles.openMap}>
                        <Icon name="expand" size={18}/>
                        Open map
                    </ClassicLink>
                </div>
                <div className={styles.mapArea}>
                    <MapView interactive/>
                </div>
            </section>
        );
    }

    const tile = (
        <Tile title="Map" span={2}>
            <div className={styles.mapPhone}>
                <MapView interactive={false}/>
            </div>
        </Tile>
    );

    // MapView then shows its own Retry button, which must not end up inside a link
    if (rawMap === undefined && isError) {
        return tile;
    }

    return (
        <ClassicLink to="/" aria-label="Open map" className={cx(styles.tileLink, styles.span2)}>
            {tile}
        </ClassicLink>
    );
};
