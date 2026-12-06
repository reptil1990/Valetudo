import { useValetudoEventsQuery } from "@api/hooks";
import React from "react";
import { cx } from "../components/cx";
import { BellIcon } from "./BellIcon";
import styles from "./Events.module.css";
import { EventsSheet } from "./EventsSheet";

export interface EventsButtonProps {
    variant: "floating" | "rail";
    className?: string;
}

export const EventsButton = ({variant, className}: EventsButtonProps): React.ReactElement => {
    const {data: events, isPending, isError, isFetching, refetch} = useValetudoEventsQuery();
    const [open, setOpen] = React.useState(false);

    const unprocessed = events?.filter(event => !event.processed).length ?? 0;

    let badge: string | null = null;
    let name = "Events";
    if (!isPending && isError) {
        badge = "!";
        name = "Events, could not be loaded";
    } else if (!isPending && unprocessed > 0) {
        badge = String(unprocessed);
        name = `Events, ${unprocessed} unprocessed`;
    }

    return (
        <>
            <button
                type="button"
                className={cx(styles.button, styles[variant], className)}
                aria-label={name}
                aria-haspopup="dialog"
                title="Events and Notifications"
                onClick={() => {
                    setOpen(true);
                }}
            >
                <span className={styles.iconWrap}>
                    <BellIcon/>
                    {badge !== null && <span className={styles.badge}>{badge}</span>}
                </span>
                {variant === "rail" && <span className={styles.label}>Events</span>}
            </button>
            <EventsSheet
                open={open}
                onClose={() => {
                    setOpen(false);
                }}
                events={events}
                failed={isError}
                refreshing={isFetching}
                onRefresh={() => {
                    void refetch();
                }}
            />
        </>
    );
};
