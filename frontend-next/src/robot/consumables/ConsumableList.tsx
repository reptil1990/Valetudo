import { useConsumablePropertiesQuery, useConsumableStateQuery } from "@api/hooks";
import React from "react";
import { Tile } from "../../components";
import pageStyles from "../../pages/Page.module.css";
import styles from "./Consumables.module.css";
import { ConsumablesLoading } from "./ConsumablesLoading";
import { ConsumableTile } from "./ConsumableTile";

const ConsumableList = (): React.ReactElement => {
    const properties = useConsumablePropertiesQuery();
    const states = useConsumableStateQuery();

    if (properties.data === undefined || states.data === undefined) {
        if (properties.isError || states.isError) {
            return (
                <div className={pageStyles.grid}>
                    <Tile
                        title="Consumables"
                        state="error"
                        onRetry={() => {
                            if (properties.isError) {
                                void properties.refetch();
                            }
                            if (states.isError) {
                                void states.refetch();
                            }
                        }}
                    />
                </div>
            );
        }

        return <ConsumablesLoading/>;
    }

    const stateData = states.data;

    return (
        <div className={styles.grid}>
            {properties.data.availableConsumables.map(consumable => (
                <ConsumableTile
                    key={`${consumable.type}_${consumable.subType}`}
                    consumable={consumable}
                    state={stateData.find(e => e.type === consumable.type && e.subType === consumable.subType)}
                />
            ))}
        </div>
    );
};

export default ConsumableList;
