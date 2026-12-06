import { useLogLevelMutation, useLogLevelQuery, useValetudoLogQuery } from "@api/hooks";
import { LogLevel } from "@api/types";
import React from "react";
import { CapsuleButton, PageHeader, SelectSheet, SettingRow, TextField } from "../components";
import optionStyles from "../robot/options/options.module.css";
import styles from "./log/Log.module.css";
import { LogViewer } from "./log/LogViewer";
import { filterLog, parseLog } from "./log/parseLog";

const LogLevelControl = (): React.ReactElement => {
    const {data: logLevel} = useLogLevelQuery();
    const {mutate: setLogLevel, isPending} = useLogLevelMutation();
    const [open, setOpen] = React.useState(false);
    const current = logLevel?.current || "info";

    return (
        <SettingRow
            label="Current Level"
            control={
                <>
                    <CapsuleButton aria-haspopup="dialog" loading={isPending} onClick={() => setOpen(true)}>
                        {current}
                    </CapsuleButton>
                    <SelectSheet
                        open={open}
                        onClose={() => setOpen(false)}
                        title="Current Level"
                        options={(logLevel?.presets ?? []).map(preset => ({value: preset, label: preset}))}
                        value={current as LogLevel}
                        onSelect={level => setLogLevel({level: level})}
                    />
                </>
            }
        />
    );
};

const LogPage = (): React.ReactElement => {
    const [filter, setFilter] = React.useState("");
    const {data: log, isFetching, isError: logError, refetch: refetchLog} = useValetudoLogQuery();
    const {isError: logLevelError, refetch: refetchLogLevel} = useLogLevelQuery();

    const lines = React.useMemo(() => parseLog(log), [log]);
    const filteredLines = React.useMemo(() => filterLog(lines, filter), [lines, filter]);

    return (
        <div className={optionStyles.page}>
            <PageHeader
                title="Log"
                back
                actions={
                    <CapsuleButton
                        icon="retry"
                        loading={isFetching}
                        onClick={() => {
                            refetchLogLevel().catch(() => {
                                /* intentional */
                            });
                            refetchLog().catch(() => {
                                /* intentional */
                            });
                        }}
                    >
                        Refresh
                    </CapsuleButton>
                }
            />
            {logError || logLevelError ? (
                <p className={optionStyles.error}>Error loading log</p>
            ) : (
                <div className={styles.layout}>
                    <div className={styles.toolbar}>
                        <TextField
                            label="Filter"
                            placeholder="Filter…"
                            value={filter}
                            onChange={setFilter}
                            className={styles.filter}
                        />
                        <div className={styles.levelControl}>
                            <LogLevelControl/>
                        </div>
                    </div>
                    <div className={styles.viewerTile}>
                        <LogViewer lines={filteredLines}/>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LogPage;
