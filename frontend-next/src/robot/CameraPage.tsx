import React from "react";
import { PageHeader, Skeleton } from "../components";

// Loaded on demand so the camera view stays out of the main chunk; the stream decoder is split off separately
const CameraScreen = React.lazy(() => import("./camera/CameraScreen"));

const CameraPage = (): React.ReactElement => {
    return (
        <React.Suspense
            fallback={(
                <>
                    <PageHeader title="Camera" back/>
                    <Skeleton height={240}/>
                </>
            )}
        >
            <CameraScreen/>
        </React.Suspense>
    );
};

export default CameraPage;
