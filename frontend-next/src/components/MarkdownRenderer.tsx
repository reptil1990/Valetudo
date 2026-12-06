import React from "react";
import ReactMarkdown, { Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";

const components: Components = {
    a: ({node: _node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer"/>,
};

const MarkdownRenderer = ({children}: { children: string }): React.ReactElement => {
    return (
        <ReactMarkdown components={components} remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>
            {children}
        </ReactMarkdown>
    );
};

export default MarkdownRenderer;
