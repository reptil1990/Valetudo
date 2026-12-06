import type { ValetudoDataPoint } from "@api/types";
import { statisticsAchievements } from "@classic/robot/res/StatisticsAchievements";
import { getFriendlyStatName, getHumanReadableStatValue } from "@classic/utils";
import React from "react";
import { AchievementBadge } from "./AchievementBadge";
import styles from "./Statistics.module.css";

export const StatisticTile = ({dataPoint}: { dataPoint: ValetudoDataPoint }): React.ReactElement => {
    const titleId = React.useId();
    // The classic list runs from the biggest achievement down, so the first one reached is the most recent
    const mostRecent = statisticsAchievements[dataPoint.type].find(achievement => {
        return dataPoint.value >= achievement.value;
    });

    return (
        <section className={styles.tile} aria-labelledby={titleId}>
            <div className={styles.totalHead}>
                <AchievementBadge earned={mostRecent !== undefined} size={64}/>
                <div className={styles.totalText}>
                    <h2 id={titleId} className={styles.totalName}>{`Total ${getFriendlyStatName(dataPoint)}`}</h2>
                    <p className={styles.totalValue}>{getHumanReadableStatValue(dataPoint)}</p>
                </div>
            </div>
            {mostRecent !== undefined ? (
                <p className={styles.achievement}>
                    <span className={styles.achievementTitle}>{mostRecent.title}</span>
                    <span className={styles.description}>{mostRecent.description}</span>
                </p>
            ) : (
                <p className={styles.description}>No achievement yet</p>
            )}
        </section>
    );
};

export const AchievementSection = ({dataPoint}: { dataPoint: ValetudoDataPoint }): React.ReactElement => {
    const titleId = React.useId();

    return (
        <section className={styles.section} aria-labelledby={titleId}>
            <h2 id={titleId} className={styles.sectionTitle}>{`${getFriendlyStatName(dataPoint)} Achievements`}</h2>
            <ul className={styles.badges}>
                {[...statisticsAchievements[dataPoint.type]].reverse().map(achievement => {
                    const earned = dataPoint.value >= achievement.value;

                    return (
                        <li key={achievement.title} className={styles.badgeItem}>
                            <AchievementBadge earned={earned} size={56}/>
                            {earned ? (
                                <>
                                    <span className={styles.achievementTitle}>{achievement.title}</span>
                                    <span className={styles.description}>{achievement.description}</span>
                                    <span className={styles.achievedAt}>
                                        <span className={styles.achievedLabel}>Achieved at</span>
                                        <span>
                                            {getHumanReadableStatValue({
                                                type: dataPoint.type,
                                                value: achievement.value,
                                                timestamp: dataPoint.timestamp,
                                            })}
                                        </span>
                                    </span>
                                </>
                            ) : (
                                <span className={styles.notYet}>Not yet achieved</span>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};
