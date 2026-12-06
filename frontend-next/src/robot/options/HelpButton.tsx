import React from "react";
import { CapsuleButton, Sheet } from "../../components";
import styles from "./options.module.css";

interface Block {
    level: number;
    text: string;
}

// The classic help texts only use headings, paragraphs and bold text, so they are rendered without a markdown library
const parseBlocks = (markdown: string): Block[] => {
    return markdown.trim().split(/\n\s*\n/).map(block => {
        const heading = /^(#{1,6}) +(\S.*)$/.exec(block.trim());

        if (heading !== null) {
            return {level: heading[1].length, text: heading[2].trim()};
        }

        return {level: 0, text: block.split("\n").map(line => line.trim()).join(" ")};
    });
};

const renderInline = (text: string): React.ReactNode[] => {
    return text.split(/\*\*(.+?)\*\*/).map((part, index) => {
        return index % 2 === 1 ? <strong key={index}>{part}</strong> : part;
    });
};

export interface HelpButtonProps {
    text: string;
}

export const HelpButton = ({text}: HelpButtonProps): React.ReactElement => {
    const [open, setOpen] = React.useState(false);
    const blocks = React.useMemo(() => parseBlocks(text), [text]);
    const [first, ...rest] = blocks;
    const titled = first?.level > 0;

    return (
        <>
            <CapsuleButton aria-haspopup="dialog" onClick={() => setOpen(true)}>Help</CapsuleButton>
            <Sheet open={open} onClose={() => setOpen(false)} title={titled ? first.text : "Help"}>
                <div className={styles.help}>
                    {(titled ? rest : blocks).map((block, index) => {
                        if (block.level === 0) {
                            return <p key={index}>{renderInline(block.text)}</p>;
                        }

                        return <h3 key={index} className={styles.helpHeading}>{block.text}</h3>;
                    })}
                </div>
            </Sheet>
        </>
    );
};
