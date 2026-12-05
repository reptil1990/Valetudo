import { valetudoAPI } from "@api/client";
import { useObstacleImagesPropertiesQuery, useObstacleImagesQuery } from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { Sheet, Skeleton } from "../components";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./ObstacleSheet.module.css";

export interface ObstacleDetails {
    label?: string;
    id?: string;
}

export interface ObstacleSheetProps {
    obstacle: ObstacleDetails | null;
    onClose: () => void;
}

// The robots' map parsers append the confidence to the label, e.g. "Pedestal (75%)"
const LABEL_WITH_CONFIDENCE = /^(.+) \(([^()]+)\)$/;

const parseLabel = (label: string | undefined): { name: string, confidence?: string } => {
    if (label === undefined || label === "") {
        return {name: "Unknown"};
    }

    const match = LABEL_WITH_CONFIDENCE.exec(label);

    return match === null ? {name: label} : {name: match[1], confidence: match[2]};
};

type ImageState = "loading" | "loaded" | "failed";

const ObstacleImage = ({id}: { id: string }): React.ReactElement | null => {
    const {data: imagesState} = useObstacleImagesQuery();
    const {data: properties} = useObstacleImagesPropertiesQuery();
    const [state, setState] = React.useState<ImageState>("loading");

    if (imagesState?.enabled === false) {
        return null;
    }

    const aspectRatio = properties === undefined ? "4 / 3" : `${properties.dimensions.width} / ${properties.dimensions.height}`;
    // valetudoAPI's base URL is set for pages served under /next/; the classic constant would resolve below it
    const src = `${valetudoAPI.defaults.baseURL}/robot/capabilities/${Capability.ObstacleImages}/img/${encodeURIComponent(id)}`;

    return (
        <div
            className={styles.image}
            style={{aspectRatio: aspectRatio}}
            data-testid="obstacle-image"
            aria-busy={state === "loading"}
        >
            {state === "failed" ? (
                <p className={styles.unavailable}>Image not available</p>
            ) : (
                <>
                    {state === "loading" && <Skeleton height="100%" className={styles.placeholder}/>}
                    {imagesState !== undefined && (
                        <img
                            src={src}
                            alt="Photo of the obstacle"
                            className={state === "loaded" ? styles.photo : styles.hiddenPhoto}
                            onLoad={() => {
                                setState("loaded");
                            }}
                            onError={() => {
                                setState("failed");
                            }}
                        />
                    )}
                </>
            )}
        </div>
    );
};

export const ObstacleSheet = ({obstacle, onClose}: ObstacleSheetProps): React.ReactElement => {
    const [imagesSupported] = useCapabilitiesSupported(Capability.ObstacleImages);
    const {name, confidence} = parseLabel(obstacle?.label);

    return (
        <Sheet open={obstacle !== null} onClose={onClose} title="Obstacle">
            {imagesSupported && obstacle?.id !== undefined && <ObstacleImage key={obstacle.id} id={obstacle.id}/>}
            <dl className={styles.details}>
                <div className={styles.row}>
                    <dt>Type</dt>
                    <dd className={styles.value}>{name}</dd>
                </div>
                {confidence !== undefined && (
                    <div className={styles.row}>
                        <dt>Confidence</dt>
                        <dd className={styles.value}>{confidence}</dd>
                    </div>
                )}
            </dl>
        </Sheet>
    );
};
