import { useTimerInfoQuery } from "@api/hooks";
import { Timer } from "@api/types";
import React from "react";
import { Tile } from "../components";
import { cx } from "../components/cx";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./dashboard.module.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Timers are stored in UTC with 0 = Sunday
export const nextTimerRun = (timers: Timer[], now: Date): Date | undefined => {
    let next: Date | undefined;

    timers.filter(timer => timer.enabled).forEach(timer => {
        for (let daysAhead = 0; daysAhead <= 7; daysAhead++) {
            const run = new Date(Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                now.getUTCDate() + daysAhead,
                timer.hour,
                timer.minute
            ));

            if (run > now && timer.dow.includes(run.getUTCDay())) {
                if (next === undefined || run < next) {
                    next = run;
                }
                break;
            }
        }
    });

    return next;
};

const formatRun = (run: Date): string => {
    const hours = String(run.getHours()).padStart(2, "0");
    const minutes = String(run.getMinutes()).padStart(2, "0");

    return `${WEEKDAYS[run.getDay()]} ${hours}:${minutes}`;
};

export const TimerTile = ({span}: { span?: 1 | 2 }): React.ReactElement => {
    const {data: timers, isError, refetch} = useTimerInfoQuery();

    if (timers === undefined) {
        return (
            <Tile
                icon="timer"
                title="Next timer"
                span={span}
                state={isError ? "error" : "loading"}
                onRetry={() => {
                    void refetch();
                }}
            />
        );
    }

    const next = nextTimerRun(Object.values(timers), new Date());

    return (
        <ClassicLink to="/valetudo/timers" className={cx(styles.tileLink, span === 2 && styles.span2)}>
            <Tile icon="timer" title="Next timer">
                <span className={styles.value}>{next !== undefined ? formatRun(next) : "No timers"}</span>
            </Tile>
        </ClassicLink>
    );
};
