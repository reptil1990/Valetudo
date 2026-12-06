import {
    useCleanSegmentsMutation,
    useMapCustomizationsMutation,
    useMapCustomizationsQuery,
    useMapSegmentationPropertiesQuery,
    useSegmentsQuery,
} from "@api/hooks";
import type { MapSegmentationActionRequestParameters, Segment } from "@api/types";
import React from "react";
import { ColorSheet, Tile } from "../../components";
import { useRobotCanStart } from "../../map/live/ActionBar";
import { useApiRequest } from "../../map/live/ApiRequest";
import { segmentCleanRequest } from "../../map/live/integrationRequests";
import pageStyles from "../../pages/Page.module.css";
import { RoomOption } from "./RoomOption";
import { RoomsLoading } from "./RoomsLoading";
import styles from "./Rooms.module.css";
import { StartBar } from "./StartBar";

interface Room {
    id: string;
    name: string;
}

const toRooms = (segments: Segment[]): Room[] => {
    return segments.map(segment => {
        return {id: segment.id, name: segment.name?.trim() || `Room ${segment.id}`};
    }).sort((a, b) => {
        return a.name.localeCompare(b.name, undefined, {numeric: true});
    });
};

const useRoomColors = (): {
    colors: Record<string, string> | undefined;
    setColor: (id: string, color: string | undefined) => void;
} => {
    const {data: customizations} = useMapCustomizationsQuery();
    const {mutate: sendCustomizations} = useMapCustomizationsMutation();
    // Shown while saving; dropped when the robot answers, so a failed save falls back to the robot's colours
    const [pending, setPending] = React.useState<Record<string, string> | undefined>(undefined);
    const colors = pending ?? customizations?.segmentColors;

    const setColor = (id: string, color: string | undefined): void => {
        if (colors === undefined) {
            return;
        }

        const next = {...colors};
        if (color === undefined) {
            delete next[id];
        } else {
            next[id] = color;
        }

        setPending(next);
        sendCustomizations({segmentColors: next}, {
            onSettled: () => {
                setPending(undefined);
            },
        });
    };

    return {colors: colors, setColor: setColor};
};

const RoomSelection = (): React.ReactElement => {
    const {data: segments, isError: segmentsError, refetch: refetchSegments} = useSegmentsQuery();
    const {data: properties, isError: propertiesError, refetch: refetchProperties} = useMapSegmentationPropertiesQuery();
    const [selected, setSelected] = React.useState<string[]>([]);
    const [iterations, setIterations] = React.useState(1);
    const {colors, setColor} = useRoomColors();
    const [colorRoom, setColorRoom] = React.useState<Room | undefined>(undefined);
    const canStart = useRobotCanStart();
    const clearSelection = React.useCallback(() => {
        setSelected([]);
    }, []);
    const {mutate: cleanSegments, isPending} = useCleanSegmentsMutation({onSuccess: clearSelection});

    // Same payload as the live map's room action
    const parameters: MapSegmentationActionRequestParameters | undefined = properties !== undefined && selected.length > 0 ? {
        segment_ids: selected,
        iterations: iterations,
        customOrder: properties.customOrderSupport,
    } : undefined;
    const apiRequest = useApiRequest(() => {
        return parameters !== undefined ? segmentCleanRequest(parameters) : undefined;
    }, parameters !== undefined);

    const rooms = React.useMemo(() => {
        return segments !== undefined ? toRooms(segments) : undefined;
    }, [segments]);

    if (rooms === undefined) {
        if (segmentsError) {
            return (
                <Tile
                    title="Rooms"
                    state="error"
                    onRetry={() => {
                        void refetchSegments();
                    }}
                />
            );
        }

        return <RoomsLoading/>;
    }

    if (rooms.length === 0) {
        return (
            <div className={pageStyles.grid}>
                <Tile>
                    <p className={pageStyles.text}>This robot has not reported any rooms yet.</p>
                </Tile>
            </div>
        );
    }

    const showOrder = properties?.customOrderSupport === true;

    return (
        <>
            <ul className={styles.grid} aria-label="Rooms">
                {rooms.map(room => {
                    const index = selected.indexOf(room.id);

                    return (
                        <RoomOption
                            key={room.id}
                            id={room.id}
                            name={room.name}
                            checked={index !== -1}
                            order={showOrder && index !== -1 ? index + 1 : undefined}
                            onToggle={() => {
                                setSelected(current => {
                                    return current.includes(room.id) ?
                                        current.filter(id => id !== room.id) :
                                        [...current, room.id];
                                });
                            }}
                            color={colors?.[room.id]}
                            colorDisabled={colors === undefined}
                            onColorClick={() => {
                                setColorRoom(room);
                            }}
                        />
                    );
                })}
            </ul>
            <ColorSheet
                open={colorRoom !== undefined}
                onClose={() => {
                    setColorRoom(undefined);
                }}
                title={colorRoom !== undefined ? `Colour of ${colorRoom.name}` : ""}
                value={colorRoom !== undefined ? colors?.[colorRoom.id] : undefined}
                onChange={color => {
                    if (colorRoom !== undefined) {
                        setColor(colorRoom.id, color);
                    }
                }}
            />
            <StartBar
                properties={properties}
                propertiesError={propertiesError}
                onRetryProperties={() => {
                    void refetchProperties();
                }}
                selectedCount={selected.length}
                iterations={iterations}
                onIterationsChange={setIterations}
                canStart={canStart}
                pending={isPending}
                onClear={clearSelection}
                onStart={() => {
                    if (parameters !== undefined && canStart) {
                        cleanSegments(parameters);
                    }
                }}
                apiRequest={apiRequest}
            />
            {apiRequest.sheet}
        </>
    );
};

export default RoomSelection;
