import React from "react";
import { CapsuleButton } from "../components";

export interface RefreshButtonProps {
    fetching: boolean;
    onRefresh: () => Promise<unknown>;
}

export const RefreshButton = ({fetching, onRefresh}: RefreshButtonProps): React.ReactElement => {
    return (
        <CapsuleButton
            icon="retry"
            aria-label="Refresh"
            loading={fetching}
            onClick={() => {
                onRefresh().catch(() => {
                    /* intentional */
                });
            }}
        />
    );
};
