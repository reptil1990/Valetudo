import React from "react";
import { Tile } from "../components";
import { ClassicLink } from "../shell/ClassicLink";
import styles from "./Page.module.css";
import placeholderStyles from "./PlaceholderPage.module.css";

export interface PlaceholderPageProps {
    title: string;
    classicPath: string;
}

const PlaceholderPage = ({title, classicPath}: PlaceholderPageProps): React.ReactElement => {
    return (
        <div className={styles.page}>
            <h1 className={styles.heading}>{title}</h1>
            <div className={styles.grid}>
                <Tile>
                    <p className={styles.text}>This page is coming soon</p>
                    <ClassicLink to={classicPath} className={placeholderStyles.link}>Open in classic UI</ClassicLink>
                </Tile>
            </div>
        </div>
    );
};

export default PlaceholderPage;
