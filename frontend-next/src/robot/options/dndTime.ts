import { DoNotDisturbTime } from "@api/types";

const pad = (value: number): string => {
    return value.toString().padStart(2, "0");
};

// The robot stores DND times in UTC; like the classic page, they are converted on the current day's offset
export const utcToLocalTime = (time: DoNotDisturbTime, reference: Date = new Date()): string => {
    const date = new Date(reference.getTime());
    date.setUTCHours(time.hour, time.minute, 0, 0);

    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const localTimeToUtc = (value: string, reference: Date = new Date()): DoNotDisturbTime | null => {
    if (!value) {
        return null;
    }

    const [hours, minutes] = value.split(":").map(Number);
    const date = new Date(reference.getTime());
    date.setHours(hours, minutes, 0, 0);

    return {hour: date.getUTCHours(), minute: date.getUTCMinutes()};
};

export const formatUtcTime = (time: DoNotDisturbTime | undefined): string => {
    if (!time) {
        return "??:??";
    }

    return `${pad(time.hour)}:${pad(time.minute)}`;
};
