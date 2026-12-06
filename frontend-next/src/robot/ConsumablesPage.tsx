import { Capability } from "@api/types";
import React from "react";
import { CapsuleButton, PageHeader, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { ConsumablesLoading } from "./consumables/ConsumablesLoading";

// Loaded on demand to keep the main chunk small
const ConsumableList = React.lazy(() => import("./consumables/ConsumableList"));
const ConsumablesHelpSheet = React.lazy(() => import("./consumables/ConsumablesHelpSheet"));

const ConsumablesPage = (): React.ReactElement => {
    const [supported] = useCapabilitiesSupported(Capability.ConsumableMonitoring);
    const [helpOpen, setHelpOpen] = React.useState(false);
    // Stays mounted after the first opening so the sheet can animate closed
    const [helpRequested, setHelpRequested] = React.useState(false);

    return (
        <div className={pageStyles.page}>
            <PageHeader
                title="Consumables"
                subtitle="Monitor and reset consumable states"
                back
                actions={supported ? (
                    <CapsuleButton
                        onClick={() => {
                            setHelpRequested(true);
                            setHelpOpen(true);
                        }}
                    >
                        Help
                    </CapsuleButton>
                ) : undefined}
            />
            {supported ? (
                <React.Suspense fallback={<ConsumablesLoading/>}>
                    <ConsumableList/>
                </React.Suspense>
            ) : (
                <div className={pageStyles.grid}>
                    <Tile>
                        <p className={pageStyles.text}>This robot does not support consumable monitoring.</p>
                    </Tile>
                </div>
            )}
            {helpRequested && (
                <React.Suspense fallback={null}>
                    <ConsumablesHelpSheet
                        open={helpOpen}
                        onClose={() => {
                            setHelpOpen(false);
                        }}
                    />
                </React.Suspense>
            )}
        </div>
    );
};

export default ConsumablesPage;
