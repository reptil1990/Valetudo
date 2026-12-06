import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MovementVector, useMovementSampler, ZERO_VECTOR } from "../useMovementSampler";

const FORWARD: MovementVector = {velocity: 1, angle: 0};
const LEFT: MovementVector = {velocity: 0, angle: -120};

const setHidden = (hidden: boolean): void => {
    Object.defineProperty(document, "hidden", {configurable: true, get: () => hidden});
    document.dispatchEvent(new Event("visibilitychange"));
};

const setup = (send = vi.fn(async (_vector: MovementVector): Promise<void> => undefined), enabled = true) => {
    const hook = renderHook(({on}: { on: boolean }) => useMovementSampler(send, on), {initialProps: {on: enabled}});

    return {...hook, send: send};
};

describe("useMovementSampler", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(document, "hidden", {configurable: true, get: () => false});
    });

    it("sends a vector right away and then every 250 ms while it is held", async () => {
        const {result, send} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        expect(send).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenLastCalledWith(FORWARD);

        await act(async () => vi.advanceTimersByTimeAsync(249));
        expect(send).toHaveBeenCalledTimes(1);
        await act(async () => vi.advanceTimersByTimeAsync(1));
        expect(send).toHaveBeenCalledTimes(2);

        act(() => result.current.setVector(LEFT));
        await act(async () => vi.advanceTimersByTimeAsync(250));
        expect(send).toHaveBeenLastCalledWith(LEFT);
        expect(result.current.vector).toEqual(LEFT);
    });

    it("keeps one request in flight and sends only the newest vector after it", async () => {
        const resolvers: (() => void)[] = [];
        const send = vi.fn((_vector: MovementVector) => new Promise<void>(resolve => resolvers.push(resolve)));
        const {result} = setup(send);

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(250));
        act(() => result.current.setVector(LEFT));
        await act(async () => vi.advanceTimersByTimeAsync(250));
        expect(send).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolvers[0]();
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(send).toHaveBeenCalledTimes(2);
        expect(send).toHaveBeenLastCalledWith(LEFT);
    });

    it("ignores failed requests and keeps sampling", async () => {
        const send = vi.fn(async (_vector: MovementVector) => {
            throw new Error("offline");
        });
        const {result} = setup(send);

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(500));
        expect(send).toHaveBeenCalledTimes(3);
    });

    it("sends a zero vector once and stops sampling on release", async () => {
        const {result, send} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(300));
        act(() => result.current.stop());
        await act(async () => vi.advanceTimersByTimeAsync(0));
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
        const calls = send.mock.calls.length;

        await act(async () => vi.advanceTimersByTimeAsync(2000));
        expect(send).toHaveBeenCalledTimes(calls);
        expect(result.current.vector).toEqual(ZERO_VECTOR);
    });

    it("does not send anything when nothing was moving", async () => {
        const {result, send} = setup();

        act(() => result.current.stop());
        await act(async () => vi.advanceTimersByTimeAsync(1000));
        expect(send).not.toHaveBeenCalled();
    });

    it("stops when the page is hidden", async () => {
        const {result, send} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        act(() => setHidden(true));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
        const calls = send.mock.calls.length;

        await act(async () => vi.advanceTimersByTimeAsync(2000));
        expect(send).toHaveBeenCalledTimes(calls);
        expect(result.current.vector).toEqual(ZERO_VECTOR);
    });

    it("stops when the window loses focus", async () => {
        const {result, send} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        act(() => {
            window.dispatchEvent(new Event("blur"));
        });
        await act(async () => vi.advanceTimersByTimeAsync(0));
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
        const calls = send.mock.calls.length;

        await act(async () => vi.advanceTimersByTimeAsync(2000));
        expect(send).toHaveBeenCalledTimes(calls);
    });

    it("stops when manual control gets disabled and ignores input while disabled", async () => {
        const {result, send, rerender} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        rerender({on: false});
        await act(async () => vi.advanceTimersByTimeAsync(0));
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
        const calls = send.mock.calls.length;

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(2000));
        expect(send).toHaveBeenCalledTimes(calls);
        expect(result.current.vector).toEqual(ZERO_VECTOR);
    });

    it("sends a zero vector and stops sampling on unmount", async () => {
        const {result, send, unmount} = setup();

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        unmount();
        await vi.advanceTimersByTimeAsync(0);
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
        const calls = send.mock.calls.length;

        await vi.advanceTimersByTimeAsync(2000);
        expect(send).toHaveBeenCalledTimes(calls);
    });

    it("sends the zero vector after the request in flight, not instead of it", async () => {
        const resolvers: (() => void)[] = [];
        const send = vi.fn((_vector: MovementVector) => new Promise<void>(resolve => resolvers.push(resolve)));
        const {result, unmount} = setup(send);

        act(() => result.current.setVector(FORWARD));
        await act(async () => vi.advanceTimersByTimeAsync(0));
        unmount();
        expect(send).toHaveBeenCalledTimes(1);

        resolvers[0]();
        await vi.advanceTimersByTimeAsync(0);
        expect(send).toHaveBeenCalledTimes(2);
        expect(send).toHaveBeenLastCalledWith(ZERO_VECTOR);
    });
});
