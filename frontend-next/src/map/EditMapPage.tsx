import { useRobotMapQuery } from "@api/hooks";
import React from "react";
import InteractiveMap from "./InteractiveMap";
import styles from "./EditMapPage.module.css";

const EditMapPage = (): React.ReactElement => {
    const {data: rawMap} = useRobotMapQuery();

    return (
        <div className={styles.page}>
            {rawMap !== undefined && <InteractiveMap rawMap={rawMap}/>}
        </div>
    );
};

export default EditMapPage;
