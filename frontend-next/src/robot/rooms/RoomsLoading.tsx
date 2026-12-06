import React from "react";
import { Skeleton } from "../../components";
import pageStyles from "../../pages/Page.module.css";

export const RoomsLoading = (): React.ReactElement => {
    return (
        <div className={pageStyles.grid} aria-busy="true">
            {[0, 1, 2, 3].map(i => <Skeleton key={i} height={60}/>)}
        </div>
    );
};
