import React from "react";
import { Tile } from "../components";
import styles from "./Page.module.css";

const HomePage = (): React.ReactElement => {
    return (
        <div className={styles.grid}>
            <Tile icon="home" title="Home">
                <p className={styles.text}>Dashboard coming soon</p>
            </Tile>
        </div>
    );
};

export default HomePage;
