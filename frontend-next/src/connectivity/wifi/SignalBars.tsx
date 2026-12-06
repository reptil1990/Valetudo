import React from "react";
import styles from "./wifi.module.css";

// The old page's Wi-Fi bar icons; decorative, the dBm value is always shown as text next to it
export const SignalBars = ({level, size = 24}: { level: 0 | 1 | 2 | 3 | 4 | null, size?: number }): React.ReactElement => {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={styles.bars}>
            {[0, 1, 2, 3].map(index => {
                const height = 5 + index * 5;

                return (
                    <rect
                        key={index}
                        x={2 + index * 5.5}
                        y={21 - height}
                        width={4}
                        height={height}
                        rx={1.5}
                        className={level !== null && index < level ? styles.barOn : styles.barOff}
                    />
                );
            })}
            {level === null && <path d="M4 4l16 16" className={styles.cross}/>}
        </svg>
    );
};
