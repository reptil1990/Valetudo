import { valetudoAPI } from "@api/client";
import { Capability, DuststreamingProperties } from "@api/types";
import { getScaledConfusedPlaceholderDog } from "@classic/components/res/ValetudogPlaceholder";
import React from "react";
import styles from "./CameraStream.module.css";

// Read when the player starts: under /next/ apiBase.ts has replaced the classic UI's "./api/v2"
const streamUrl = (): string => {
    return `${valetudoAPI.defaults.baseURL}/robot/capabilities/${Capability.Duststreaming}/stream`;
};

const DuststreamCanvas = ({width, height}: { width: number, height: number }): React.ReactElement => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);

    React.useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas === null) {
            return;
        }

        let cancelled = false;
        let player: { destroy: () => void } | null = null;

        // Loaded on demand so the decoder stays out of the main chunk
        import("jsmpeg").then(({CRTCompositor, FetchSource, Player}) => {
            if (cancelled) {
                return;
            }

            player = new Player(streamUrl(), {
                source: FetchSource,
                canvas: canvas,
                autoplay: true,
                reconnectInterval: 3,
                decodeFirstFrame: false,
                videoWidth: width,
                videoHeight: height,
                createRenderer: (options) => new CRTCompositor(options, {label: "VALETUDO"}),
            });
        }).catch(() => {
            // Without the decoder chunk the frame simply stays black
        });

        return () => {
            cancelled = true;
            try {
                player?.destroy();
            } catch {
                // The player may already have torn itself down after a stream error
            }
        };
    }, [width, height]);

    return <canvas ref={canvasRef} className={styles.media}/>;
};

export const CameraStream = ({properties, playing}: { properties: DuststreamingProperties, playing: boolean }): React.ReactElement => {
    if (playing && properties.duststreamerInstalled) {
        return <DuststreamCanvas width={properties.width} height={properties.height}/>;
    }

    return (
        <img
            className={styles.media}
            src={getScaledConfusedPlaceholderDog(properties.width, properties.height)}
            alt="Camera stream unavailable"
        />
    );
};
