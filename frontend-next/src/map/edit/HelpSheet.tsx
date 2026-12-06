import { MapAnnotationsHelp } from "@classic/map/res/MapAnnotationsHelp";
import { SegmentEditHelp } from "@classic/map/res/SegmentEditHelp";
import { VirtualRestrictionEditHelp } from "@classic/map/res/VirtualRestrictionEditHelp";
import React from "react";
import { Sheet } from "../../components";
import type { EditMode } from "./editStructures";
import { GlassLinesHelp } from "./GlassLinesHelp";
import styles from "./HelpSheet.module.css";

const HELP_TEXTS: Record<EditMode, string> = {
    rooms: SegmentEditHelp,
    restrictions: VirtualRestrictionEditHelp,
    annotations: MapAnnotationsHelp,
    glass: GlassLinesHelp,
};

interface Block {
    level: number;
    text: string;
}

// The classic help texts only use headings and paragraphs, so they are rendered without a markdown library
const parseBlocks = (markdown: string): Block[] => {
    return markdown.trim().split(/\n\s*\n/).map(block => {
        const heading = /^(#{1,6}) +(\S.*)$/.exec(block.trim());

        if (heading !== null) {
            return {level: heading[1].length, text: heading[2].trim()};
        }

        return {level: 0, text: block.split("\n").map(line => line.trim()).join(" ")};
    });
};

export interface HelpSheetProps {
    mode: EditMode;
    open: boolean;
    onClose: () => void;
}

export const HelpSheet = ({mode, open, onClose}: HelpSheetProps): React.ReactElement => {
    const blocks = React.useMemo(() => parseBlocks(HELP_TEXTS[mode]), [mode]);
    const [first, ...rest] = blocks;
    const titled = first?.level > 0;

    return (
        <Sheet open={open} onClose={onClose} title={titled ? first.text : "Help"}>
            <div className={styles.help}>
                {(titled ? rest : blocks).map((block, index) => {
                    if (block.level === 0) {
                        return <p key={index}>{block.text}</p>;
                    }

                    return <h3 key={index} className={block.level <= 3 ? styles.heading : styles.subheading}>{block.text}</h3>;
                })}
            </div>
        </Sheet>
    );
};
