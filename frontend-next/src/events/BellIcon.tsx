import React from "react";

export const BellIcon = ({size = 22}: { size?: number }): React.ReactElement => {
    return (
        <svg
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
            <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z"/>
            <path d="M10 20.5a2 2 0 0 0 4 0"/>
        </svg>
    );
};
