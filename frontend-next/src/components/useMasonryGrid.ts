import React from "react";

const PIXEL_TRACK = /^\d+(\.\d+)?px$/;

const columnCount = (style: CSSStyleDeclaration): number => {
    const tracks = style.gridTemplateColumns.split(" ").filter(Boolean);

    return tracks.length > 0 && tracks.every(track => PIXEL_TRACK.test(track)) ? tracks.length : 0;
};

/*
 * Lets tiles of different heights pack like masonry in a multi-column grid instead of leaving holes below
 * the shorter tiles of each row: every tile spans as many 1 px rows as it is tall (plus the gap), so the
 * grid's auto-placement puts the next tile into the column that ends first. Tiles keep their reading order
 * from the top left. Single-column layouts are left untouched. The grid must align its items to the start.
 */
export const useMasonryGrid = <T extends HTMLElement>(): React.RefCallback<T> => {
    return React.useCallback((grid: T | null) => {
        if (grid === null || typeof ResizeObserver === "undefined") {
            return;
        }

        const layout = (): void => {
            const style = window.getComputedStyle(grid);
            const children = Array.from(grid.children) as Array<HTMLElement>;

            if (columnCount(style) < 2) {
                grid.style.removeProperty("grid-auto-rows");
                grid.style.removeProperty("row-gap");
                grid.style.removeProperty("margin-bottom");
                children.forEach(child => {
                    child.style.removeProperty("grid-row-end");
                });

                return;
            }

            const gap = parseFloat(style.columnGap) || 0;
            grid.style.gridAutoRows = "1px";
            grid.style.rowGap = "0px";
            // Every tile carries the gap below it; the last one in each column must not lengthen the page
            grid.style.marginBottom = `${-gap}px`;
            children.forEach(child => {
                const span = `span ${Math.max(1, Math.ceil(child.offsetHeight + gap))}`;
                if (child.style.gridRowEnd !== span) {
                    child.style.gridRowEnd = span;
                }
            });
        };

        const resizeObserver = new ResizeObserver(layout);
        const observeChildren = (): void => {
            resizeObserver.disconnect();
            resizeObserver.observe(grid);
            Array.from(grid.children).forEach(child => {
                resizeObserver.observe(child);
            });
        };
        const mutationObserver = new MutationObserver(() => {
            observeChildren();
            layout();
        });

        observeChildren();
        mutationObserver.observe(grid, {childList: true});
        layout();

        return () => {
            resizeObserver.disconnect();
            mutationObserver.disconnect();
        };
    }, []);
};
