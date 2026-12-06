import { useQuirksQuery } from "@api/hooks";
import { Capability } from "@api/types";
import { QuirksHelp } from "@classic/robot/capabilities/res/QuirksHelp";
import React from "react";
import { CapsuleButton, PageHeader, useMasonryGrid } from "../../components";
import { useCapabilitiesSupported } from "../../shell/CapabilitiesProvider";
import { HelpButton } from "./HelpButton";
import styles from "./options.module.css";
import { QuirkRow } from "./QuirkRow";

const QuirksList = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: quirks, isError, isPending, isFetching, refetch} = useQuirksQuery();

    const sorted = React.useMemo(() => {
        return [...(quirks ?? [])].sort((a, b) => a.title.localeCompare(b.title));
    }, [quirks]);

    let content: React.ReactNode = null;
    if (isError) {
        content = <p className={styles.error}>Error loading quirks.</p>;
    } else if (!isPending && sorted.length === 0) {
        content = <p>No quirks. You might want to reload</p>;
    } else if (sorted.length > 0) {
        content = (
            <div ref={gridRef} className={styles.grid}>
                {sorted.map(quirk => (
                    <div key={quirk.id} className={styles.group}>
                        <QuirkRow quirk={quirk}/>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className={styles.page} aria-busy={isFetching || undefined}>
            <PageHeader
                title="Quirks"
                back
                actions={
                    <>
                        <CapsuleButton
                            icon="retry"
                            loading={isFetching}
                            onClick={() => {
                                refetch().catch(() => {
                                    /* intentional */
                                });
                            }}
                        >
                            Refresh
                        </CapsuleButton>
                        <HelpButton text={QuirksHelp}/>
                    </>
                }
            />
            {content}
        </div>
    );
};

const Quirks = (): React.ReactElement => {
    const [quirksSupported] = useCapabilitiesSupported(Capability.Quirks);

    if (!quirksSupported) {
        return (
            <div className={styles.page}>
                <PageHeader title="Quirks" back/>
                <p>This robot has no quirks.</p>
            </div>
        );
    }

    return <QuirksList/>;
};

export default Quirks;
