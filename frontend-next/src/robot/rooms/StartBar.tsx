import type { MapSegmentationProperties } from "@api/types";
import React from "react";
import { CapsuleButton, Skeleton, Stepper } from "../../components";
import { plural } from "../../map/live/ActionBar";
import { ApiRequest, ApiRequestButton } from "../../map/live/ApiRequest";
import styles from "./Rooms.module.css";

export interface StartBarProps {
    properties: MapSegmentationProperties | undefined;
    propertiesError: boolean;
    onRetryProperties: () => void;
    selectedCount: number;
    iterations: number;
    onIterationsChange: (value: number) => void;
    canStart: boolean;
    pending: boolean;
    onClear: () => void;
    onStart: () => void;
    apiRequest: ApiRequest;
}

export const StartBar = ({
    properties,
    propertiesError,
    onRetryProperties,
    selectedCount,
    iterations,
    onIterationsChange,
    canStart,
    pending,
    onClear,
    onStart,
    apiRequest,
}: StartBarProps): React.ReactElement => {
    if (properties === undefined) {
        return (
            <div className={styles.bar} aria-busy={!propertiesError || undefined}>
                {propertiesError ? (
                    <div className={styles.controls}>
                        <p className={styles.error}>Couldn&apos;t load the room settings</p>
                        <CapsuleButton icon="retry" onClick={onRetryProperties}>Retry</CapsuleButton>
                    </div>
                ) : (
                    <Skeleton height={56}/>
                )}
            </div>
        );
    }

    const didSelect = selectedCount > 0;

    return (
        <div className={styles.bar} role="group" aria-label="Start cleaning">
            {didSelect && !canStart && <p className={styles.hint}>Cannot start room cleaning while the robot is busy</p>}
            <div className={styles.controls}>
                {properties.iterationCount.max > 1 && (
                    <div className={styles.iterations} role="group" aria-label="Iterations">
                        <span className={styles.iterationsLabel} aria-hidden="true">Iterations</span>
                        <Stepper
                            value={iterations}
                            min={1}
                            max={properties.iterationCount.max}
                            onChange={onIterationsChange}
                            format={value => `${value}×`}
                        />
                    </div>
                )}
                {didSelect && <CapsuleButton icon="close" size="lg" aria-label="Clear selection" title="Clear selection" onClick={onClear}/>}
                <ApiRequestButton request={apiRequest} size="lg"/>
                <CapsuleButton
                    {...apiRequest.pressHandlers}
                    className={styles.start}
                    variant="primary"
                    size="lg"
                    icon="play"
                    loading={pending}
                    disabled={!didSelect || !canStart}
                    onClick={event => {
                        if (!apiRequest.isLongPressClick(event)) {
                            onStart();
                        }
                    }}
                >
                    {didSelect ? `Clean ${plural(selectedCount, "room", "rooms")}` : "Select rooms"}
                </CapsuleButton>
            </div>
        </div>
    );
};
