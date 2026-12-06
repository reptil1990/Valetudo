import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import React from "react";
import { describe, expect, it } from "vitest";
import { useToggleSetting } from "../useToggleSetting";

const deferred = (): { promise: Promise<never>, reject: (error: Error) => void } => {
    let reject: (error: Error) => void = () => undefined;
    const promise = new Promise<never>((_, rejectPromise) => {
        reject = rejectPromise;
    });

    return {promise: promise, reject: reject};
};

const setup = (mutationResult: Promise<never>) => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const wrapper = ({children}: { children: React.ReactNode }): React.ReactElement => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    return renderHook(() => {
        const query = useQuery({queryKey: ["key_lock"], queryFn: async () => ({enabled: false})});
        const mutation = useMutation({
            mutationFn: (_enable: boolean) => mutationResult,
            onError: () => undefined,
        });

        return useToggleSetting(query, mutation);
    }, {wrapper: wrapper});
};

describe("useToggleSetting", () => {
    it("is disabled until the server value has loaded", async () => {
        const {result} = setup(deferred().promise);

        expect(result.current.disabled).toBe(true);
        await waitFor(() => expect(result.current.disabled).toBe(false));
        expect(result.current.checked).toBe(false);
    });

    it("shows the requested value while sending and reverts to the server value when the mutation rejects", async () => {
        const request = deferred();
        const {result} = setup(request.promise);
        await waitFor(() => expect(result.current.disabled).toBe(false));

        act(() => {
            result.current.onChange(true);
        });

        await waitFor(() => expect(result.current.disabled).toBe(true));
        expect(result.current.checked).toBe(true);

        await act(async () => {
            request.reject(new Error("robot unreachable"));
        });

        await waitFor(() => expect(result.current.disabled).toBe(false));
        expect(result.current.checked).toBe(false);
    });
});
