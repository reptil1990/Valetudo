import type { Timer } from "@api/types";
import { convertTimer } from "@classic/valetudo/timers/TimerUtils";

// Timers are stored in UTC. Like the classic page, the browser's current offset is used, so they do not follow DST.
export const toLocalTimer = (timer: Timer): Timer => {
    return convertTimer(timer, new Date().getTimezoneOffset() * -1);
};

export const toUtcTimer = (timer: Timer): Timer => {
    return convertTimer(timer, new Date().getTimezoneOffset());
};

export const formatTime = (hour: number, minute: number): string => {
    return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
};
