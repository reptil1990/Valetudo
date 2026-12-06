import React from "react";
import { PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { ClassicLink } from "../shell/ClassicLink";

const RobotCoveragePage = (): React.ReactElement => {
    return (
        <div className={pageStyles.page}>
            <PageHeader title="Robot coverage map" back/>
            <div className={pageStyles.grid}>
                <Tile>
                    <p>Coming soon</p>
                    <ClassicLink to="/options/map_management/robot_coverage" className={pageStyles.capsuleLink}>Open in classic UI</ClassicLink>
                </Tile>
            </div>
        </div>
    );
};

export default RobotCoveragePage;
