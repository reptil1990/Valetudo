import { Capability } from "@api/types";
import React from "react";
import { Navigate } from "react-router-dom";
import { useDuststreamingConfigurationQuery, useDuststreamingPropertiesQuery } from "@api/hooks";
import { PageHeader, Skeleton } from "../../components";
import { cx } from "../../components/cx";
import { useCapabilitiesSupported } from "../../shell/CapabilitiesProvider";
import styles from "./CameraScreen.module.css";
import { CameraStream } from "./CameraStream";

const CameraView = (): React.ReactElement => {
    const {data: configuration} = useDuststreamingConfigurationQuery();
    const {data: properties} = useDuststreamingPropertiesQuery();
    const [fullscreen, setFullscreen] = React.useState(false);

    React.useEffect(() => {
        if (!fullscreen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                setFullscreen(false);
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [fullscreen]);

    // Same rule as the classic camera route: only a configuration that says "off" sends the user away
    if (configuration?.enabled === false) {
        return <Navigate to="/" replace/>;
    }

    return (
        <div className={styles.page}>
            <PageHeader title="Camera" back/>
            {properties === undefined ? (
                <Skeleton height={240} className={styles.loading}/>
            ) : (
                // Not inside a glass tile: its backdrop-filter would confine the fixed full-screen frame to the tile
                <button
                    type="button"
                    className={cx(styles.frame, fullscreen && styles.fullscreen)}
                    style={{"--ratio": `${properties.width} / ${properties.height}`} as React.CSSProperties}
                    aria-label={fullscreen ? "Exit full screen" : "Show full screen"}
                    onClick={() => setFullscreen(previous => !previous)}
                >
                    <CameraStream properties={properties} playing={configuration?.enabled === true}/>
                </button>
            )}
        </div>
    );
};

const CameraScreen = (): React.ReactElement => {
    const [supported] = useCapabilitiesSupported(Capability.Duststreaming);

    if (!supported) {
        return <Navigate to="/" replace/>;
    }

    return <CameraView/>;
};

export default CameraScreen;
