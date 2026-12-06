import React from "react";
import { cx } from "../../components/cx";
import styles from "./Statistics.module.css";

export interface AchievementBadgeProps {
    earned: boolean;
    size: number;
}

// The rosette of the classic award, without its text: titles are shown as page text next to it
export const AchievementBadge = ({earned, size}: AchievementBadgeProps): React.ReactElement => {
    return (
        <svg
            className={cx(styles.badge, earned ? styles.earned : styles.unearned)}
            width={size}
            height={size}
            viewBox="0 0 104 104"
            aria-hidden="true"
            focusable="false"
        >
            <g transform="matrix(.97692 0 0 .97692 -21.269 -1.3921)">
                <path
                    className={styles.rosette}
                    d="m75 106.08-8.67-5.792-10.226 2.033-5.793-8.668-10.226-2.035-2.035-10.226-8.669-5.793 2.033-10.226-5.792-8.67 5.792-8.67-2.033-10.226 8.669-5.793 2.035-10.226 10.226-2.035 5.793-8.669 10.226 2.033 8.67-5.792 8.67 5.792 10.226-2.033 5.793 8.669 10.226 2.035 2.035 10.226 8.668 5.793-2.033 10.226 5.792 8.67-5.792 8.67 2.033 10.226-8.668 5.793-2.035 10.226-10.226 2.035-5.793 8.668-10.226-2.033z"
                    strokeWidth="3"
                />
                <path
                    className={styles.ring}
                    d="m75 101.51-7.8677-5.2561-9.2797 1.8449-5.2569-7.866-9.2797-1.8467-1.8467-9.2798-7.8668-5.257 1.8449-9.2798-5.256-7.8678 5.256-7.8678-1.8449-9.2798 7.8668-5.257 1.8467-9.2798 9.2797-1.8467 5.2569-7.8669 9.2797 1.8449 7.8677-5.2561 7.8677 5.2561 9.2797-1.8449 5.2569 7.8669 9.2797 1.8467 1.8467 9.2798 7.8659 5.257-1.8449 9.2798 5.256 7.8678-5.256 7.8678 1.8449 9.2798-7.8659 5.257-1.8467 9.2798-9.2797 1.8467-5.2569 7.866-9.2797-1.8449z"
                    fill="none"
                    strokeWidth=".90747"
                />
            </g>
            {earned ? (
                <path
                    className={styles.glyph}
                    d="M52 30l6.5 13.2 14.5 2.1-10.5 10.2 2.5 14.5L52 63.2l-13 6.8 2.5-14.5L31 45.3l14.5-2.1z"
                />
            ) : (
                <text className={styles.glyph} x="52" y="63" textAnchor="middle" fontSize="30" fontWeight="700">?</text>
            )}
        </svg>
    );
};
