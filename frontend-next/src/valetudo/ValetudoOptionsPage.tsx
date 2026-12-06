import React from "react";
import { PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { ClassicLink } from "../shell/ClassicLink";

const ValetudoOptionsPage = (): React.ReactElement => {
    return (
        <div className={pageStyles.page}>
            <PageHeader title="Valetudo options" back/>
            <div className={pageStyles.grid}>
                <Tile>
                    <p>Coming soon</p>
                    <ClassicLink to="/options/valetudo" className={pageStyles.capsuleLink}>Open in classic UI</ClassicLink>
                </Tile>
            </div>
        </div>
    );
};

export default ValetudoOptionsPage;
