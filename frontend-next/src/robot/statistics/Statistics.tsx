import { useTotalStatisticsQuery } from "@api/hooks";
import type { ValetudoDataPointType } from "@api/types";
import React from "react";
import { Tile } from "../../components";
import pageStyles from "../../pages/Page.module.css";
import styles from "./Statistics.module.css";
import { StatisticsLoading } from "./StatisticsLoading";
import { AchievementSection, StatisticTile } from "./StatisticTile";

const SORT_ORDER: Record<ValetudoDataPointType, number> = {
    "time": 1,
    "area": 2,
    "count": 3,
};

const Statistics = (): React.ReactElement => {
    const {data, isError, refetch} = useTotalStatisticsQuery();

    const statistics = React.useMemo(() => {
        // Copied: the classic page sorted the cached query data in place
        return data?.slice().sort((a, b) => {
            return (SORT_ORDER[a.type] ?? 10) - (SORT_ORDER[b.type] ?? 10);
        });
    }, [data]);

    if (statistics === undefined) {
        if (isError) {
            return (
                <div className={pageStyles.grid}>
                    <Tile
                        title="Statistics"
                        state="error"
                        onRetry={() => {
                            void refetch();
                        }}
                    />
                </div>
            );
        }

        return <StatisticsLoading/>;
    }

    return (
        <>
            <div className={styles.totals}>
                {statistics.map(dataPoint => <StatisticTile key={dataPoint.type} dataPoint={dataPoint}/>)}
            </div>
            {statistics.map(dataPoint => <AchievementSection key={dataPoint.type} dataPoint={dataPoint}/>)}
        </>
    );
};

export default Statistics;
