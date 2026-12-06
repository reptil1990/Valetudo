import { useTimerCreationMutation, useTimerInfoQuery, useTimerPropertiesQuery } from "@api/hooks";
import { Timer, ValetudoTimerActionType } from "@api/types";
import { TimersHelp } from "@classic/valetudo/timers/res/TimersHelp";
import React from "react";
import { CapsuleButton, Markdown, PageHeader, Sheet, Tile } from "../components";
import pageStyles from "../pages/Page.module.css";
import { TimerCard } from "./timers/TimerCard";
import { TimerEditor } from "./timers/TimerEditor";
import { toUtcTimer } from "./timers/timerTime";
import styles from "./timers/Timers.module.css";

// In local time, like everything the editor shows
const timerTemplate: Timer = {
    id: "",
    enabled: true,
    dow: [1, 2, 3, 4, 5],
    hour: 6,
    minute: 0,
    action: {
        type: ValetudoTimerActionType.FULL_CLEANUP,
        params: {},
    },
};

const TimersPage = (): React.ReactElement => {
    const {data: timers, isError: timersError, refetch: refetchTimers} = useTimerInfoQuery();
    const {data: timerProperties, isError: propertiesError, refetch: refetchProperties} = useTimerPropertiesQuery();
    const {mutate: createTimer} = useTimerCreationMutation();
    const [adding, setAdding] = React.useState(false);
    const [helpOpen, setHelpOpen] = React.useState(false);

    let content: React.ReactNode;
    if (timersError || propertiesError) {
        content = (
            <div className={styles.grid}>
                <Tile>
                    <p className={styles.errorText}>Error loading timers</p>
                    <CapsuleButton
                        icon="retry"
                        className={styles.retry}
                        onClick={() => {
                            if (timersError) {
                                void refetchTimers();
                            }
                            if (propertiesError) {
                                void refetchProperties();
                            }
                        }}
                    >
                        Retry
                    </CapsuleButton>
                </Tile>
            </div>
        );
    } else if (timers === undefined || timerProperties === undefined) {
        content = (
            <div className={styles.grid}>
                <Tile state="loading"/>
                <Tile state="loading"/>
            </div>
        );
    } else if (Object.keys(timers).length === 0) {
        content = (
            <div className={styles.grid}>
                <Tile>
                    <p className={pageStyles.text}>You currently don&apos;t have any timers configured in Valetudo.</p>
                </Tile>
            </div>
        );
    } else {
        content = (
            <div className={styles.grid}>
                {Object.values(timers).map(timer => {
                    return <TimerCard key={timer.id} timer={timer} timerProperties={timerProperties}/>;
                })}
            </div>
        );
    }

    return (
        <div className={pageStyles.page}>
            <PageHeader
                title="Timers"
                actions={(
                    <>
                        <CapsuleButton
                            onClick={() => {
                                setHelpOpen(true);
                            }}
                        >
                            Help
                        </CapsuleButton>
                        <CapsuleButton
                            variant="primary"
                            icon="plus"
                            disabled={timerProperties === undefined}
                            onClick={() => {
                                setAdding(true);
                            }}
                        >
                            Add timer
                        </CapsuleButton>
                    </>
                )}
            />
            {content}
            {adding && timerProperties !== undefined && (
                <TimerEditor
                    timerInLocalTime={timerTemplate}
                    timerProperties={timerProperties}
                    onCancel={() => {
                        setAdding(false);
                    }}
                    onSave={timer => {
                        createTimer(toUtcTimer(timer));
                        setAdding(false);
                    }}
                />
            )}
            <Sheet
                open={helpOpen}
                onClose={() => {
                    setHelpOpen(false);
                }}
                title="Help"
            >
                <Markdown>{TimersHelp}</Markdown>
            </Sheet>
        </div>
    );
};

export default TimersPage;
