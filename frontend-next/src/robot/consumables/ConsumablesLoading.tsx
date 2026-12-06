import React from "react";
import { Skeleton } from "../../components";
import pageStyles from "../../pages/Page.module.css";

// Only the page's shared grid: the page's own styles stay out of the main chunk
export const ConsumablesLoading = (): React.ReactElement => {
    return (
        <div className={pageStyles.grid} aria-busy="true">
            {[0, 1, 2].map(i => <Skeleton key={i} height={150}/>)}
        </div>
    );
};
