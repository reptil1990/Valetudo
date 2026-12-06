import { Capability } from "@api/types";
import React from "react";
import { CapsuleButton, PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import ConsumableList from "./consumables/ConsumableList";
import ConsumablesHelpSheet from "./consumables/ConsumablesHelpSheet";

const ConsumablesPage = (): React.ReactElement => {
    const [supported] = useCapabilitiesSupported(Capability.ConsumableMonitoring);
    const [helpOpen, setHelpOpen] = React.useState(false);

    return (
        <div className={pageStyles.page}>
            <PageHeader
                title="Consumables"
                subtitle="Monitor and reset consumable states"
                back
                actions={supported ? (
                    <CapsuleButton
                        onClick={() => {
                            setHelpOpen(true);
                        }}
                    >
                        Help
                    </CapsuleButton>
                ) : undefined}
            />
            {supported ? (
                <ConsumableList/>
            ) : (
                <div className={pageStyles.grid}>
                    <Tile>
                        <p className={pageStyles.text}>This robot does not support consumable monitoring.</p>
                    </Tile>
                </div>
            )}
            <ConsumablesHelpSheet
                open={helpOpen}
                onClose={() => {
                    setHelpOpen(false);
                }}
            />
        </div>
    );
};

export default ConsumablesPage;
