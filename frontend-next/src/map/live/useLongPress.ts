import React from "react";

const THRESHOLD_MS = 500;
const MOVE_TOLERANCE_PX = 10;

export interface LongPressHandlers {
    onPointerDown: (event: React.PointerEvent) => void;
    onPointerMove: (event: React.PointerEvent) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
    onPointerLeave: () => void;
    onContextMenu: (event: React.MouseEvent) => void;
}

export interface LongPress {
    handlers: LongPressHandlers;
    /** Call first in the button's onClick: true for the click that ends a long press, which must not act */
    consumeClick: (event: React.MouseEvent) => boolean;
}

// Like the classic UI's use-long-press setup: threshold 500 ms, cancelled by movement
export const useLongPress = (onLongPress: () => void): LongPress => {
    const callback = React.useRef(onLongPress);
    const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const start = React.useRef({x: 0, y: 0});
    const fired = React.useRef(false);

    React.useEffect(() => {
        callback.current = onLongPress;
    });

    const cancel = React.useCallback(() => {
        clearTimeout(timer.current);
        timer.current = undefined;
    }, []);

    React.useEffect(() => cancel, [cancel]);

    const handlers = React.useMemo((): LongPressHandlers => {
        return {
            onPointerDown: event => {
                if (event.button > 0) {
                    return;
                }

                cancel();
                fired.current = false;
                start.current = {x: event.clientX, y: event.clientY};
                timer.current = setTimeout(() => {
                    timer.current = undefined;
                    fired.current = true;
                    callback.current();
                }, THRESHOLD_MS);
            },
            onPointerMove: event => {
                if (
                    timer.current !== undefined &&
                    Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > MOVE_TOLERANCE_PX
                ) {
                    cancel();
                }
            },
            onPointerUp: cancel,
            onPointerCancel: cancel,
            onPointerLeave: cancel,
            // Keeps touch browsers from opening their context menu over the button
            onContextMenu: event => {
                if (timer.current !== undefined || fired.current) {
                    event.preventDefault();
                }
            },
        };
    }, [cancel]);

    const consumeClick = React.useCallback((event: React.MouseEvent): boolean => {
        const wasLongPress = fired.current;
        fired.current = false;

        // detail 0: a keyboard activation, never the end of a press
        return wasLongPress && event.detail !== 0;
    }, []);

    return {handlers: handlers, consumeClick: consumeClick};
};
