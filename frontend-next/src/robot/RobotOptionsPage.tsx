import React from "react";
import { PageHeader } from "../components";

const RobotOptions = React.lazy(() => import("./options/RobotOptions"));

// Loaded on demand so the robot option pages stay out of the main chunk
const RobotOptionsPage = (): React.ReactElement => {
    return (
        <React.Suspense fallback={<PageHeader title="Robot options" back/>}>
            <RobotOptions/>
        </React.Suspense>
    );
};

export default RobotOptionsPage;
