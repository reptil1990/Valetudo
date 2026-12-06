import { Capability } from "@api/types";
import React from "react";
import { Link } from "react-router-dom";
import { Icon, PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { RoomsLoading } from "./rooms/RoomsLoading";
import styles from "./rooms/MapLink.module.css";

// Loaded on demand to keep the main chunk small
const RoomSelection = React.lazy(() => import("./rooms/RoomSelection"));

const RoomsPage = (): React.ReactElement => {
    const [segmentation] = useCapabilitiesSupported(Capability.MapSegmentation);

    return (
        <div className={pageStyles.page}>
            <PageHeader
                title="Rooms"
                actions={
                    <Link to="/map" className={styles.mapLink}>
                        <Icon name="map" size={18}/>
                        Show on map
                    </Link>
                }
            />
            {segmentation ? (
                <React.Suspense fallback={<RoomsLoading/>}>
                    <RoomSelection/>
                </React.Suspense>
            ) : (
                <div className={pageStyles.grid}>
                    <Tile>
                        <p className={pageStyles.text}>This robot does not support room cleaning.</p>
                    </Tile>
                </div>
            )}
        </div>
    );
};

export default RoomsPage;
