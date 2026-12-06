import React from "react";

// Bar thresholds of the classic page, adapted there from Android 7.1.2
const barsFor = (signal: number): number => {
    if (signal >= -55) {
        return 4;
    } else if (signal >= -66) {
        return 3;
    } else if (signal >= -77) {
        return 2;
    } else if (signal >= -88) {
        return 1;
    }

    return 0;
};

const ARCS = [
    "M10.6 17.4a2 2 0 0 1 2.8 0",
    "M7.8 14.6a6 6 0 0 1 8.4 0",
    "M5 11.8a10 10 0 0 1 14 0",
    "M2.2 9a14 14 0 0 1 19.6 0",
];

export const SignalIcon = ({signal}: { signal?: number }): React.ReactElement => {
    const bars = signal === undefined ? null : barsFor(signal);

    return (
        <svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
        >
            <circle cx="12" cy="20" r="1" fill="currentColor"/>
            {ARCS.map((d, index) => (
                <path key={d} d={d} opacity={bars === null || index < bars ? 1 : 0.3} strokeDasharray={bars === null ? "2 2.5" : undefined}/>
            ))}
        </svg>
    );
};
