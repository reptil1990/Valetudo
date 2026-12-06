import React from "react";

export interface MovementVector {
    velocity: number;
    angle: number;
}

export type MovementSender = (vector: MovementVector) => Promise<void>;

export const ZERO_VECTOR: MovementVector = {velocity: 0, angle: 0};

const SAMPLE_INTERVAL_MS = 250;

const isZero = (vector: MovementVector): boolean => {
    return vector.velocity === 0 && vector.angle === 0;
};

export interface MovementSampler {
    vector: MovementVector;
    setVector: (vector: MovementVector) => void;
    stop: () => void;
}

/*
 * Port of the classic MovementSampler: while the vector is non-zero it is sent right away and then every 250 ms,
 * with at most one request in flight (only the newest waiting vector is sent after it). Going back to zero sends
 * one zero vector. Hiding the page, losing window focus, disabling manual control and unmounting all stop movement.
 */
export const useMovementSampler = (send: MovementSender, enabled: boolean): MovementSampler => {
    const [vector, setVectorState] = React.useState<MovementVector>(ZERO_VECTOR);
    const vectorRef = React.useRef<MovementVector>(ZERO_VECTOR);
    const sendRef = React.useRef(send);
    const enabledRef = React.useRef(enabled);
    const intervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
    const queueRef = React.useRef<{ busy: boolean, pending: MovementVector | null }>({busy: false, pending: null});

    React.useEffect(() => {
        sendRef.current = send;
    }, [send]);

    const trySend = React.useCallback((next: MovementVector): void => {
        const queue = queueRef.current;
        if (queue.busy) {
            queue.pending = next;

            return;
        }

        queue.busy = true;
        void (async () => {
            try {
                await sendRef.current(next);
            } catch {
                // The next sample replaces a lost command
            }
            queue.busy = false;

            if (queue.pending !== null) {
                const pending = queue.pending;
                queue.pending = null;
                trySend(pending);
            }
        })();
    }, []);

    const stopSampling = React.useCallback((): void => {
        if (intervalRef.current === null) {
            return;
        }

        clearInterval(intervalRef.current);
        intervalRef.current = null;
        trySend(ZERO_VECTOR);
    }, [trySend]);

    const setVector = React.useCallback((next: MovementVector): void => {
        const target = enabledRef.current ? next : ZERO_VECTOR;
        vectorRef.current = target;
        setVectorState(target);

        if (isZero(target)) {
            stopSampling();
        } else if (intervalRef.current === null) {
            trySend(target);
            intervalRef.current = setInterval(() => {
                trySend(vectorRef.current);
            }, SAMPLE_INTERVAL_MS);
        }
    }, [stopSampling, trySend]);

    const stop = React.useCallback((): void => {
        setVector(ZERO_VECTOR);
    }, [setVector]);

    React.useEffect(() => {
        enabledRef.current = enabled;
        if (!enabled) {
            stop();
        }
    }, [enabled, stop]);

    React.useEffect(() => {
        const handleVisibilityChange = (): void => {
            if (document.hidden) {
                stop();
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("blur", stop);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            window.removeEventListener("blur", stop);
        };
    }, [stop]);

    React.useEffect(() => {
        return stopSampling;
    }, [stopSampling]);

    return {vector: vector, setVector: setVector, stop: stop};
};
