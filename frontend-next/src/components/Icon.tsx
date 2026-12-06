import React from "react";
import { cx } from "./cx";
import styles from "./Icon.module.css";

const paths = {
    home: <path d="M3.5 10.5 12 3.5l8.5 7M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9"/>,
    rooms: (
        <>
            <rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/>
            <rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/>
            <rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/>
            <rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/>
        </>
    ),
    drive: <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>,
    more: (
        <g fill="currentColor" stroke="none">
            <circle cx="5.5" cy="12" r="1.75"/>
            <circle cx="12" cy="12" r="1.75"/>
            <circle cx="18.5" cy="12" r="1.75"/>
        </g>
    ),
    timer: (
        <>
            <circle cx="12" cy="13" r="7.5"/>
            <path d="M12 9.5V13l2.5 2.5M9.5 2.5h5"/>
        </>
    ),
    consumables: (
        <>
            <circle cx="12" cy="12" r="2.5"/>
            <path d="M12 9.5V3M14.2 13.25l5.6 3.25M9.8 13.25l-5.6 3.25"/>
        </>
    ),
    play: <path fill="currentColor" d="M7.5 4.8v14.4a1 1 0 0 0 1.52.85l11.5-7.2a1 1 0 0 0 0-1.7L9.02 3.95A1 1 0 0 0 7.5 4.8Z"/>,
    pause: (
        <g fill="currentColor" stroke="none">
            <rect x="6" y="4" width="4" height="16" rx="1.2"/>
            <rect x="14" y="4" width="4" height="16" rx="1.2"/>
        </g>
    ),
    stop: <rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" stroke="none"/>,
    dock: <path d="M3.5 20.5h17M6 20.5V10a6 6 0 0 1 12 0v10.5M12.8 9.5l-2 3h2.4l-2 3"/>,
    battery: (
        <>
            <rect x="2.5" y="7" width="17" height="10" rx="2.5"/>
            <path d="M22 10.5v3"/>
            <rect x="5" y="9.5" width="9" height="5" rx="1" fill="currentColor" stroke="none"/>
        </>
    ),
    fan: (
        <>
            <circle cx="12" cy="12" r="1.5"/>
            <path d="M12 10.5c-2-2.5-2.2-6.6.3-7 3 .2 2.6 4.6-.3 7Z"/>
            <path d="M12 10.5c-2-2.5-2.2-6.6.3-7 3 .2 2.6 4.6-.3 7Z" transform="rotate(120 12 12)"/>
            <path d="M12 10.5c-2-2.5-2.2-6.6.3-7 3 .2 2.6 4.6-.3 7Z" transform="rotate(240 12 12)"/>
        </>
    ),
    water: <path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0c0-4.2 6-10.6 6-10.6Z"/>,
    mode: (
        <>
            <path d="M4 7h9.5M18.5 7H20M4 17h3.5M12.5 17H20"/>
            <circle cx="16" cy="7" r="2.5"/>
            <circle cx="10" cy="17" r="2.5"/>
        </>
    ),
    map: <path d="M9 4 3.5 6.2v13.8L9 17.8l6 2.2 5.5-2.2V4L15 6.2 9 4ZM9 4v13.8M15 6.2V20"/>,
    expand: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>,
    retry: <path d="M20 12a8 8 0 1 1-2.35-5.65M20 4v5h-5"/>,
    close: <path d="M6 6l12 12M18 6 6 18"/>,
    back: <path d="M15 4.5 7.5 12l7.5 7.5"/>,
    check: <path d="M4.5 12.5l5 5 10-11"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    minus: <path d="M5 12h14"/>,
    sun: (
        <>
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>
        </>
    ),
    moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>,
    info: (
        <>
            <circle cx="12" cy="12" r="8.5"/>
            <path d="M12 11v5.5"/>
            <circle cx="12" cy="7.75" r="0.6" fill="currentColor"/>
        </>
    ),
    warning: (
        <>
            <path d="M10.3 4.2 2.9 17.4a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"/>
            <path d="M12 9.5v4.5"/>
            <circle cx="12" cy="17" r="0.6" fill="currentColor"/>
        </>
    ),
    error: (
        <>
            <circle cx="12" cy="12" r="8.5"/>
            <path d="M9 9l6 6M15 9l-6 6"/>
        </>
    ),
    eye: (
        <>
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/>
            <circle cx="12" cy="12" r="3"/>
        </>
    ),
    eyeOff: (
        <>
            <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.6 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 5.4-1.6"/>
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17"/>
        </>
    ),
};

export type IconName = keyof typeof paths;

export const iconNames = Object.keys(paths) as IconName[];

export interface IconProps {
    name: IconName;
    size?: number;
    className?: string;
}

export const Icon = ({name, size = 20, className}: IconProps): React.ReactElement => {
    return (
        <svg
            className={cx(styles.icon, className)}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {paths[name]}
        </svg>
    );
};
