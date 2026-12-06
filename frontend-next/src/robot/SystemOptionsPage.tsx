import React from "react";
import { PageHeader } from "../components";

const SystemOptions = React.lazy(() => import("./options/SystemOptions"));

// Loaded on demand so the robot option pages stay out of the main chunk
const SystemOptionsPage = (): React.ReactElement => {
    return (
        <React.Suspense fallback={<PageHeader title="System options" back/>}>
            <SystemOptions/>
        </React.Suspense>
    );
};

export default SystemOptionsPage;
