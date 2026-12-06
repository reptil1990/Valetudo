import React from "react";
import { PageHeader, Tile } from "../components";
import { cx } from "../components/cx";
import pageStyles from "../pages/Page.module.css";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./ProvisioningPage.module.css";

const ProvisioningPage = (): React.ReactElement => {
    return (
        <main className={cx(pageStyles.page, styles.screen)}>
            <PageHeader title="Provisioning"/>
            <div className={pageStyles.grid}>
                <Tile>
                    <p>Coming soon</p>
                    <ClassicLink to="/" className={pageStyles.capsuleLink}>Open in classic UI</ClassicLink>
                </Tile>
            </div>
        </main>
    );
};

export default ProvisioningPage;
