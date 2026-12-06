import { useValetudoEventsInteraction } from "@api/hooks";
import { ValetudoEvent } from "@api/types";
import React from "react";
import { CapsuleButton, Sheet } from "../components";
import { EventItem } from "./EventItem";
import styles from "./Events.module.css";

export interface EventsSheetProps {
    open: boolean;
    onClose: () => void;
    events: ValetudoEvent[] | undefined;
    failed: boolean;
    refreshing: boolean;
    onRefresh: () => void;
}

export const EventsSheet = ({open, onClose, events, failed, refreshing, onRefresh}: EventsSheetProps): React.ReactElement => {
    const {mutate: interact} = useValetudoEventsInteraction();

    let content: React.ReactNode;
    if (events !== undefined && events.length > 0) {
        content = (
            <ul className={styles.list}>
                {events.map(event => (
                    <EventItem
                        key={event.id}
                        event={event}
                        onInteract={interaction => {
                            interact({id: event.id, interaction: {interaction: interaction}});
                        }}
                    />
                ))}
            </ul>
        );
    } else {
        content = <p className={styles.empty}>{failed && events === undefined ? "Couldn't load events" : "No events"}</p>;
    }

    return (
        <Sheet open={open} onClose={onClose} title="Events">
            <div className={styles.toolbar}>
                <CapsuleButton icon="retry" loading={refreshing} onClick={onRefresh}>Refresh</CapsuleButton>
            </div>
            {content}
        </Sheet>
    );
};
