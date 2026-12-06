import React from "react";
import { PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { ClassicLink } from "../shell/ClassicLink";

const SystemInformationPage = (): React.ReactElement => {
    return (
        <div className={pageStyles.page}>
            <PageHeader title="System information" back/>
            <div className={pageStyles.grid}>
                <Tile>
                    <p>Coming soon</p>
                    <ClassicLink to="/valetudo/system_information" className={pageStyles.capsuleLink}>Open in classic UI</ClassicLink>
                </Tile>
            </div>
        </div>
    );
};

export default SystemInformationPage;
