import { Capability } from "@api/types";
import React from "react";
import { PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import Statistics from "./statistics/Statistics";

const StatisticsPage = (): React.ReactElement => {
    const [supported] = useCapabilitiesSupported(Capability.TotalStatistics);

    return (
        <div className={pageStyles.page}>
            <PageHeader title="Statistics" back/>
            {supported ? (
                <Statistics/>
            ) : (
                <div className={pageStyles.grid}>
                    <Tile>
                        <p className={pageStyles.text}>This robot does not support total statistics.</p>
                    </Tile>
                </div>
            )}
        </div>
    );
};

export default StatisticsPage;
