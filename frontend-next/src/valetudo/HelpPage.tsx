import { HelpText } from "@classic/valetudo/res/HelpText";
import React from "react";
import { PageHeader } from "../components";
import optionStyles from "../robot/options/options.module.css";
import { MarkdownSections } from "./help/MarkdownSections";

const HelpPage = (): React.ReactElement => {
    return (
        <div className={optionStyles.page}>
            <PageHeader title="General help" back/>
            <div className={optionStyles.grid}>
                <MarkdownSections markdown={HelpText}/>
            </div>
        </div>
    );
};

export default HelpPage;
