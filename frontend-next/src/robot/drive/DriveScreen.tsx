import { Capability } from "@api/types";
import React from "react";
import { useDuststreamingConfigurationQuery, useDuststreamingPropertiesQuery } from "@api/hooks";
import { PageHeader } from "../../components";
import { cx } from "../../components/cx";
import { useCapabilitiesSupported } from "../../shell/CapabilitiesProvider";
import { CameraStream } from "../camera/CameraStream";
import styles from "./Drive.module.css";
import { HighResolutionPanel, StandardPanel } from "./ManualControlPanel";

const DriveLayout = ({camera, controls}: { camera: React.ReactNode, controls: React.ReactNode }): React.ReactElement => {
    return (
        <div className={cx(styles.layout, camera !== null && styles.withCamera)}>
            {camera}
            <div className={cx(styles.tile, styles.controls)}>
                <div className={styles.panel}>{controls}</div>
            </div>
        </div>
    );
};

const DriveWithCamera = ({controls}: { controls: React.ReactNode }): React.ReactElement => {
    const {data: properties} = useDuststreamingPropertiesQuery();
    const {data: configuration} = useDuststreamingConfigurationQuery();

    let camera: React.ReactNode = null;
    if (configuration?.enabled === true && properties !== undefined) {
        camera = (
            <section aria-label="Camera" className={cx(styles.tile, styles.camera)}>
                <div className={styles.frame} style={{"--ratio": `${properties.width} / ${properties.height}`} as React.CSSProperties}>
                    <CameraStream properties={properties} playing={true}/>
                </div>
            </section>
        );
    }

    return <DriveLayout camera={camera} controls={controls}/>;
};

const DriveScreen = (): React.ReactElement => {
    const [highResolution, standard, duststreaming] = useCapabilitiesSupported(
        Capability.HighResolutionManualControl,
        Capability.ManualControl,
        Capability.Duststreaming
    );

    let content: React.ReactNode;
    if (highResolution || standard) {
        const controls = highResolution ? <HighResolutionPanel/> : <StandardPanel/>;
        content = duststreaming ? <DriveWithCamera controls={controls}/> : <DriveLayout camera={null} controls={controls}/>;
    } else {
        content = (
            <div className={styles.tile}>
                <p className={styles.error}>This robot does not support manual control.</p>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <PageHeader title="Drive"/>
            {content}
        </div>
    );
};

export default DriveScreen;
