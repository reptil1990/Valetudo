import React from "react";
import { CapsuleButton } from "../../components";

export interface RefreshButtonProps {
    title: string;
    loading: boolean;
    refetch: () => Promise<unknown>;
}

export const RefreshButton = ({title, loading, refetch}: RefreshButtonProps): React.ReactElement => {
    return (
        <CapsuleButton
            icon="retry"
            aria-label={`Refresh ${title}`}
            loading={loading}
            onClick={() => {
                refetch().catch(() => {
                    /* intentional */
                });
            }}
        />
    );
};
