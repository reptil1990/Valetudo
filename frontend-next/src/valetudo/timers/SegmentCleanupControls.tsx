import { useMapSegmentationPropertiesQuery, useSegmentsQuery } from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { Icon, Skeleton, Switch } from "../../components";
import { cx } from "../../components/cx";
import { Select } from "./Select";
import styles from "./Timers.module.css";

export interface ActionControlProps {
    params: Record<string, unknown>;
    setParams: (params: Record<string, unknown>) => void;
}

interface RoomCheckboxProps {
    name: string;
    checked: boolean;
    order?: number;
    onToggle: () => void;
}

const RoomCheckbox = ({name, checked, order, onToggle}: RoomCheckboxProps): React.ReactElement => {
    const orderId = React.useId();

    return (
        <li className={styles.roomItem}>
            <label className={cx(styles.room, checked && styles.roomChecked)}>
                <input
                    type="checkbox"
                    className={styles.roomInput}
                    checked={checked}
                    aria-describedby={order !== undefined ? orderId : undefined}
                    onChange={onToggle}
                />
                <span className={styles.roomName} title={name}>{name}</span>
                <span className={styles.roomIndicator} aria-hidden="true">
                    {order !== undefined ? order : checked && <Icon name="check" size={16}/>}
                </span>
            </label>
            {order !== undefined && <span id={orderId} className={styles.visuallyHidden}>{`Order ${order}`}</span>}
        </li>
    );
};

export const SegmentCleanupControls = ({params, setParams}: ActionControlProps): React.ReactElement => {
    const segmentIds = React.useMemo(() => (params.segment_ids as string[] | undefined) ?? [], [params.segment_ids]);
    const iterationCount = (params.iterations as number | undefined) || 1;
    const customOrder = (params.custom_order as boolean | undefined) ?? false;

    const {data: segmentationProps, isPending: propsPending, isError: propsError} = useMapSegmentationPropertiesQuery();
    const {data: segments, isPending: segmentsPending, isError: segmentsError} = useSegmentsQuery();

    // Selected rooms the map no longer knows stay listed, so they can still be removed
    const rooms = React.useMemo(() => {
        const known = (segments ?? []).map(segment => {
            return {id: segment.id, name: segment.name || "Unnamed segment: " + segment.id};
        });
        const unknown = segmentIds.filter(id => !known.some(room => room.id === id)).map(id => {
            return {id: id, name: "Unnamed segment: " + id};
        });

        return [...known, ...unknown];
    }, [segments, segmentIds]);

    if (segmentsError || propsError) {
        return <p className={styles.errorText}>{`Error loading ${Capability.MapSegmentation}`}</p>;
    }

    if (propsPending || segmentsPending || segmentationProps === undefined || segments === undefined) {
        return (
            <div className={styles.controls} aria-busy="true">
                <Skeleton height={44}/>
                <Skeleton height={60}/>
            </div>
        );
    }

    const iterationOptions = [];
    for (let i = segmentationProps.iterationCount.min; i <= segmentationProps.iterationCount.max; i++) {
        iterationOptions.push({value: String(i), label: `${i} ${i === 1 ? "Iteration" : "Iterations"}`});
    }

    const showOrder = segmentationProps.customOrderSupport && customOrder;

    return (
        <div className={styles.controls}>
            <Select
                label="Iterations"
                value={String(iterationCount)}
                options={iterationOptions}
                onChange={value => {
                    setParams({...params, iterations: Number(value)});
                }}
            />
            {segmentationProps.customOrderSupport && (
                <Switch
                    label="Use custom order"
                    checked={customOrder}
                    onChange={checked => {
                        setParams({...params, custom_order: checked});
                    }}
                />
            )}
            <ul className={styles.rooms} aria-label="Segments">
                {rooms.map(room => {
                    const index = segmentIds.indexOf(room.id);

                    return (
                        <RoomCheckbox
                            key={room.id}
                            name={room.name}
                            checked={index !== -1}
                            order={showOrder && index !== -1 ? index + 1 : undefined}
                            onToggle={() => {
                                setParams({
                                    ...params,
                                    segment_ids: index !== -1 ?
                                        segmentIds.filter(id => id !== room.id) :
                                        [...segmentIds, room.id],
                                });
                            }}
                        />
                    );
                })}
            </ul>
            {segmentIds.length === 0 && <p className={styles.hint}>Select at least one segment.</p>}
        </div>
    );
};
