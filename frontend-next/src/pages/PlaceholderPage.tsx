import React from "react";
import { Link } from "react-router-dom";
import { Tile } from "../components";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./Page.module.css";
import placeholderStyles from "./PlaceholderPage.module.css";

export interface PlaceholderPageProps {
    title: string;
    /** Used when this UI has no page for it yet */
    classicPath?: string;
    /** A page of this UI that already offers what this one will */
    appLink?: { to: string, label: string };
}

const PlaceholderPage = ({title, classicPath, appLink}: PlaceholderPageProps): React.ReactElement => {
    return (
        <div className={styles.page}>
            <h1 className={styles.heading}>{title}</h1>
            <div className={styles.grid}>
                <Tile>
                    <p className={styles.text}>This page is coming soon</p>
                    {appLink !== undefined && <Link to={appLink.to} className={placeholderStyles.link}>{appLink.label}</Link>}
                    {appLink === undefined && classicPath !== undefined && (
                        <ClassicLink to={classicPath} className={placeholderStyles.link}>Open in classic UI</ClassicLink>
                    )}
                </Tile>
            </div>
        </div>
    );
};

export default PlaceholderPage;
