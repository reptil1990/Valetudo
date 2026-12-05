import React from "react";

// Relative, so leaving /next/ also works when Valetudo sits behind a path prefix
export const classicUrl = (hashPath: string): string => {
    return `../#${hashPath}`;
};

export interface ClassicLinkProps {
    to: string;
    className?: string;
    children: React.ReactNode;
}

export const ClassicLink = ({to, className, children}: ClassicLinkProps): React.ReactElement => {
    return <a href={classicUrl(to)} className={className}>{children}</a>;
};
