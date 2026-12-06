import { useDuststreamingConfigurationQuery, useDuststreamingPropertiesQuery, useRobotMapQuery } from "@api/hooks";
import { Capability, DuststreamingProperties } from "@api/types";
import React from "react";
import { Navigate } from "react-router-dom";
import { CapsuleButton, Skeleton } from "../components";
import InteractiveMap from "../map/InteractiveMap";
import { CameraStream } from "../robot/camera/CameraStream";
import { useCapabilitiesStatus, useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { useMediaQuery } from "../shell/useMediaQuery";
import styles from "./FullMap.module.css";

type CameraSize = "small" | "medium" | "large" | "xlarge" | "fullscreen";

const CAMERA_SIZE_ORDER: CameraSize[] = ["small", "medium", "large", "xlarge", "fullscreen"];

const useCameraSize = (): [CameraSize, () => void] => {
    const [cameraSize, setCameraSize] = React.useState<CameraSize>("small");
    const cycleLock = React.useRef(false);

    // The classic page ignores a second click within 75 ms
    const cycle = React.useCallback(() => {
        if (cycleLock.current) {
            return;
        }

        cycleLock.current = true;
        setTimeout(() => {
            cycleLock.current = false;
        }, 75);

        setCameraSize(previous => {
            return CAMERA_SIZE_ORDER[(CAMERA_SIZE_ORDER.indexOf(previous) + 1) % CAMERA_SIZE_ORDER.length];
        });
    }, []);

    React.useEffect(() => {
        if (cameraSize !== "fullscreen") {
            return;
        }

        const handler = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                setCameraSize("small");
            }
        };

        window.addEventListener("keydown", handler);

        return () => {
            window.removeEventListener("keydown", handler);
        };
    }, [cameraSize]);

    return [cameraSize, cycle];
};

const Spectator = ({streamingEnabled}: { streamingEnabled: boolean }): React.ReactElement => {
    const {data: rawMap, isPending, isError, refetch} = useRobotMapQuery();
    const {data: properties} = useDuststreamingPropertiesQuery();
    const [cameraSize, cycleCameraSize] = useCameraSize();
    const splitLayout = useMediaQuery("(max-aspect-ratio: 3/5)");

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
        map = <InteractiveMap rawMap={rawMap} className={styles.map}/>;
    } else if (isPending) {
        map = <Skeleton height="100%" className={styles.loading}/>;
    } else {
        map = <div className={styles.message}><p>No map data</p></div>;
    }

    const camera: DuststreamingProperties | undefined = streamingEnabled && rawMap !== undefined ? properties : undefined;
    const title = <h1 className={styles.visuallyHidden}>Spectator map</h1>;
    const busy = (rawMap === undefined && isPending && !isError) || undefined;

    if (splitLayout && camera !== undefined) {
        return (
            <div className={styles.split} data-testid="spectator-layout" data-layout="split">
                {title}
                <div className={styles.splitMap}>{map}</div>
                <div
                    className={styles.splitCamera}
                    style={{maxWidth: `${(camera.width / camera.height) * 40}vh`, aspectRatio: `${camera.width} / ${camera.height}`}}
                >
                    <CameraStream properties={camera} playing/>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page} data-testid="spectator-layout" data-layout="overlay" aria-busy={busy}>
            {title}
            {map}
            {camera !== undefined && (
                <button
                    type="button"
                    className={styles.camera}
                    data-size={cameraSize}
                    aria-label="Camera"
                    title="Change the camera size"
                    style={cameraSize !== "fullscreen" ? {aspectRatio: `${camera.width} / ${camera.height}`} : undefined}
                    onClick={cycleCameraSize}
                >
                    <CameraStream properties={camera} playing/>
                </button>
            )}
        </div>
    );
};

// Gating mirrors the classic router: dust streaming must be supported and not switched off
const SpectatorMapPage = (): React.ReactElement => {
    const [duststreaming] = useCapabilitiesSupported(Capability.Duststreaming);
    const {status} = useCapabilitiesStatus();
    const {data: configuration} = useDuststreamingConfigurationQuery({enabled: duststreaming});

    if (!duststreaming) {
        return status === "pending" ? <Skeleton height="100%" className={styles.loading}/> : <Navigate to="/" replace/>;
    }

    if (configuration?.enabled === false) {
        return <Navigate to="/" replace/>;
    }

    return <Spectator streamingEnabled={configuration?.enabled === true}/>;
};

export default SpectatorMapPage;
