import { HelpText } from "@classic/valetudo/res/HelpText";
import React from "react";
import { PageHeader, useMasonryGrid } from "../components";
import optionStyles from "../robot/options/options.module.css";
import { MarkdownSections } from "./help/MarkdownSections";

const HelpPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    return (
        <div className={optionStyles.page}>
            <PageHeader title="General help" back/>
            <div ref={gridRef} className={optionStyles.grid}>
                <MarkdownSections markdown={HelpText}/>
            </div>
        </div>
    );
};

export default HelpPage;
