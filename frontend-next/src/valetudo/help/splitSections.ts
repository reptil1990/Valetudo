export interface MarkdownSection {
    title: string | undefined;
    body: string;
}

// The classic help and about texts are long prose; one tile per "###" section lets them use the multi-column grid
export const splitSections = (markdown: string): MarkdownSection[] => {
    const sections: MarkdownSection[] = [];
    let current: MarkdownSection = {title: undefined, body: ""};

    for (const line of markdown.split("\n")) {
        const heading = /^### +(\S.*)$/.exec(line);

        if (heading !== null) {
            sections.push(current);
            current = {title: heading[1].trim(), body: ""};
        } else {
            current.body += line + "\n";
        }
    }
    sections.push(current);

    return sections
        .map(section => ({title: section.title, body: section.body.trim()}))
        .filter(section => section.title !== undefined || section.body !== "");
};
