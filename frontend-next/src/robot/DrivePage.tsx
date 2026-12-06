import React from "react";
import { PageHeader, Skeleton } from "../components";

// Loaded on demand so the drive controls stay out of the main chunk
const DriveScreen = React.lazy(() => import("./drive/DriveScreen"));

const DrivePage = (): React.ReactElement => {
    return (
        <React.Suspense
            fallback={(
                <>
                    <PageHeader title="Drive"/>
                    <Skeleton height={320}/>
                </>
            )}
        >
            <DriveScreen/>
        </React.Suspense>
    );
};

export default DrivePage;
