import React from "react";
import styles from "./System.module.css";

export interface RatioBarPartition {
    label: string;
    value: number;
    valueLabel: string;
    tone: "green" | "teal" | "red" | "purple";
}

export interface RatioBarProps {
    label: string;
    total: number;
    partitions: RatioBarPartition[];
    rest: { label: string, valueLabel: string };
    hideLegend?: boolean;
    legendValues?: boolean;
}

export const RatioBar = ({label, total, partitions, rest, hideLegend = false, legendValues = true}: RatioBarProps): React.ReactElement => {
    const summary = [...partitions, rest].map(partition => `${partition.label} ${partition.valueLabel}`).join(", ");

    return (
        <div className={styles.ratio}>
            <div role="img" aria-label={`${label}: ${summary}`} className={styles.ratioTrack}>
                {partitions.map(partition => (
                    <span
                        key={partition.label}
                        className={styles.ratioPart}
                        data-tone={partition.tone}
                        style={{width: `${Math.max(0, Math.min(100, (partition.value / total) * 100))}%`}}
                    />
                ))}
            </div>
            {!hideLegend && (
                <ul className={styles.legend} aria-hidden="true">
                    {partitions.map(partition => (
                        <li key={partition.label}>
                            <span className={styles.swatch} data-tone={partition.tone}/>
                            {partition.label}{legendValues && <span className={styles.legendValue}> {partition.valueLabel}</span>}
                        </li>
                    ))}
                    <li>
                        <span className={styles.swatch}/>
                        {rest.label}{legendValues && <span className={styles.legendValue}> {rest.valueLabel}</span>}
                    </li>
                </ul>
            )}
        </div>
    );
};
