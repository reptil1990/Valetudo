import React from "react";
import { Icon, Tile } from "../components";
import { cx } from "../components/cx";
import MapView from "../map/MapView";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./dashboard.module.css";

export const MapTile = ({desktop = false}: { desktop?: boolean }): React.ReactElement => {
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

    return (
        <ClassicLink to="/" aria-label="Open map" className={cx(styles.tileLink, styles.span2)}>
            <Tile title="Map">
                <div className={styles.mapPhone}>
                    <MapView interactive={false}/>
                </div>
            </Tile>
        </ClassicLink>
    );
};
