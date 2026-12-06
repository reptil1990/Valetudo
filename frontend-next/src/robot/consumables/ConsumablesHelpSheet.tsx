import { ConsumablesHelp } from "@classic/robot/res/ConsumablesHelp";
import React from "react";
import { Sheet } from "../../components";
import styles from "./Consumables.module.css";

type Block =
    | { kind: "heading", level: number, text: string }
    | { kind: "paragraph", text: string }
    | { kind: "list", items: string[] };

// The classic help text only uses headings, paragraphs, a list, <br/> and _emphasis_, so it is rendered without a markdown library
const parseBlocks = (markdown: string): Block[] => {
    const blocks: Block[] = [];

    markdown.trim().split(/\n\s*\n/).forEach(chunk => {
        const heading = /^(#{1,6}) +(\S.*)$/.exec(chunk.trim());
        if (heading !== null) {
            blocks.push({kind: "heading", level: heading[1].length, text: heading[2].trim()});
            return;
        }

        let paragraph: string[] = [];
        let list: string[] = [];
        const flush = (): void => {
            if (paragraph.length > 0) {
                blocks.push({kind: "paragraph", text: paragraph.join(" ")});
                paragraph = [];
            }
            if (list.length > 0) {
                blocks.push({kind: "list", items: list});
                list = [];
            }
        };

        chunk.split("\n").map(line => line.replace(/<br\s*\/?>/g, "").trim()).filter(Boolean).forEach(line => {
            if (line.startsWith("- ")) {
                if (paragraph.length > 0) {
                    flush();
                }
                list.push(line.slice(2));
            } else {
                if (list.length > 0) {
                    flush();
                }
                paragraph.push(line);
            }
        });
        flush();
    });

    return blocks;
};

const renderInline = (text: string): React.ReactNode => {
    return text.split(/(_[^_]+_)/).map((part, index) => {
        return /^_[^_]+_$/.test(part) ? <em key={index}>{part.slice(1, -1)}</em> : part;
    });
};

export interface ConsumablesHelpSheetProps {
    open: boolean;
    onClose: () => void;
}

const ConsumablesHelpSheet = ({open, onClose}: ConsumablesHelpSheetProps): React.ReactElement => {
    const blocks = React.useMemo(() => parseBlocks(ConsumablesHelp), []);
    const [first, ...rest] = blocks;
    const titled = first?.kind === "heading";

    return (
        <Sheet open={open} onClose={onClose} title={titled ? first.text : "Help"}>
            <div className={styles.help}>
                {(titled ? rest : blocks).map((block, index) => {
                    switch (block.kind) {
                        case "heading":
                            return <h3 key={index} className={block.level <= 3 ? styles.helpHeading : styles.helpSubheading}>{block.text}</h3>;
                        case "list":
                            return (
                                <ul key={index} className={styles.helpList}>
                                    {block.items.map((item, i) => <li key={i}>{renderInline(item)}</li>)}
                                </ul>
                            );
                        default:
                            return <p key={index}>{renderInline(block.text)}</p>;
                    }
                })}
            </div>
        </Sheet>
    );
};

export default ConsumablesHelpSheet;
