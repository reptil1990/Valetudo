import React from "react";
import { Link } from "react-router-dom";
import { PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import placeholderStyles from "../pages/PlaceholderPage.module.css";
import { ClassicLink } from "../shell/ClassicLink";

export interface ComingSoonProps {
    title: string;
    classicPath: string;
    /** Off for the tab bar's own destinations */
    back?: boolean;
    /** A page of this UI that already offers what this one will, shown instead of the classic page */
    appLink?: { to: string, label: string };
}

// Shared by the robot pages until each one is built
export const ComingSoon = ({title, classicPath, back = true, appLink}: ComingSoonProps): React.ReactElement => {
    return (
        <div className={pageStyles.page}>
            <PageHeader title={title} back={back}/>
            <div className={pageStyles.grid}>
                <Tile>
                    <p className={pageStyles.text}>This page is coming soon</p>
                    {appLink !== undefined ? (
                        <Link to={appLink.to} className={placeholderStyles.link}>{appLink.label}</Link>
                    ) : (
                        <ClassicLink to={classicPath} className={placeholderStyles.link}>Open in classic UI</ClassicLink>
                    )}
                </Tile>
            </div>
        </div>
    );
};
