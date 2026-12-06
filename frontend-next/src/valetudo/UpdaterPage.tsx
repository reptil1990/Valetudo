import { useUpdaterStateQuery } from "@api/hooks";
import { UpdaterHelp } from "@classic/valetudo/res/UpdaterHelp";
import React from "react";
import { CapsuleButton, PageHeader, Skeleton, useMasonryGrid } from "../components";
import { HelpButton } from "../robot/options/HelpButton";
import { OptionGroup } from "../robot/options/OptionGroup";
import optionStyles from "../robot/options/options.module.css";
import { Changelog } from "./updater/Changelog";
import styles from "./updater/Updater.module.css";
import { UpdaterStatus } from "./updater/UpdaterStatus";

const UpdaterPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: state, isPending, isFetching, isError, refetch} = useUpdaterStateQuery();

    let status: React.ReactNode;
    if (state !== undefined) {
        status = <UpdaterStatus state={state}/>;
    } else if (isError) {
        status = <p className={styles.error}>Error loading Updater state</p>;
    } else {
        status = <Skeleton height={96}/>;
    }

    let changelog: React.ReactNode = null;
    if (state?.__class === "ValetudoUpdaterApprovalPendingState" && !(state.busy)) {
        changelog = <Changelog version={state.version} changelog={state.changelog ?? ""} collapsed={false}/>;
    } else if (state?.__class === "ValetudoUpdaterNoUpdateRequiredState" && !state.busy && state.changelog) {
        changelog = <Changelog version={state.currentVersion} changelog={state.changelog} collapsed/>;
    }

    return (
        <div className={optionStyles.page}>
            <PageHeader
                title="Updater"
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
                        <HelpButton text={UpdaterHelp}/>
                    </>
                }
            />
            <div ref={gridRef} className={optionStyles.grid}>
                <OptionGroup title="Status" busy={isPending}>
                    {status}
                </OptionGroup>
                {changelog}
            </div>
        </div>
    );
};

export default UpdaterPage;
