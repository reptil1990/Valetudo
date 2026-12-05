import React from "react";

// Relative, so leaving /next/ also works when Valetudo sits behind a path prefix
export const classicUrl = (hashPath: string): string => {
    return `../#${hashPath}`;
};

export interface ClassicLinkProps {
    to: string;
    className?: string;
    "aria-label"?: string;
    children: React.ReactNode;
}

export const ClassicLink = ({to, className, "aria-label": ariaLabel, children}: ClassicLinkProps): React.ReactElement => {
    return <a href={classicUrl(to)} className={className} aria-label={ariaLabel}>{children}</a>;
};
