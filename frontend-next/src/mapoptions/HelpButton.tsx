import React from "react";
import { CapsuleButton, Markdown, Sheet } from "../components";

// The classic help texts start with a "## Title" line, which becomes the sheet's title
const splitTitle = (markdown: string): { title: string, body: string } => {
    const text = markdown.trim();
    const heading = /^#{1,6} +(\S.*)$/m.exec(text.split("\n")[0]);

    if (heading === null) {
        return {title: "Help", body: text};
    }

    return {title: heading[1].trim(), body: text.slice(text.indexOf("\n") + 1).trim()};
};

export const HelpButton = ({text}: { text: string }): React.ReactElement => {
    const [open, setOpen] = React.useState(false);
    const {title, body} = React.useMemo(() => splitTitle(text), [text]);

    return (
        <>
            <CapsuleButton aria-haspopup="dialog" onClick={() => setOpen(true)}>Help</CapsuleButton>
            <Sheet open={open} onClose={() => setOpen(false)} title={title}>
                <Markdown>{body}</Markdown>
            </Sheet>
        </>
    );
};
