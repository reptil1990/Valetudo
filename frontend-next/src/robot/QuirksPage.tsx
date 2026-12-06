import React from "react";
import { PageHeader } from "../components";

const Quirks = React.lazy(() => import("./options/Quirks"));

// Loaded on demand so the robot option pages stay out of the main chunk
const QuirksPage = (): React.ReactElement => {
    return (
        <React.Suspense fallback={<PageHeader title="Quirks" back/>}>
            <Quirks/>
        </React.Suspense>
    );
};

export default QuirksPage;
