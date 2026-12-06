import { LogLevel, LogLine } from "@api/types";

const LOG_LINE = /^\[(?<timestamp>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z)\] \[(?<level>[A-Z]+)\] (?<content>.*)$/;

export const parseLog = (raw: string | undefined): LogLine[] => {
    const lines: LogLine[] = [];

    if (!raw) {
        return lines;
    }

    for (const line of raw.split("\n")) {
        const match = LOG_LINE.exec(line);

        if (match?.groups) {
            lines.push({
                timestamp: new Date(match.groups.timestamp),
                level: match.groups.level.toLowerCase() as LogLevel,
                content: match.groups.content,
            });
        } else if (lines.length > 0) {
            lines[lines.length - 1].content += "\n" + line;
        }
    }

    return lines;
};

export const filterLog = (lines: LogLine[], filter: string): LogLine[] => {
    if (!filter) {
        return lines;
    }

    const lowerFilter = filter.toLowerCase();

    return lines.filter(line => line.level.includes(lowerFilter) || line.content.toLowerCase().includes(lowerFilter));
};
