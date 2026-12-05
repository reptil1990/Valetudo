import { fetchCapabilities } from "@api/client";
import { Capability } from "@api/types";
import { useQuery } from "@tanstack/react-query";
import React from "react";

interface CapabilitiesContextValue {
    capabilities: Capability[];
    status: "pending" | "error" | "success";
    retry: () => void;
}

const noCapabilities: Capability[] = [];

const CapabilitiesContext = React.createContext<CapabilitiesContextValue>({
    capabilities: noCapabilities,
    status: "pending",
    retry: () => undefined,
});

// Not the shared suspense hook: a failed request must leave the shell usable instead of suspending or throwing
export const CapabilitiesProvider = ({children}: { children: React.ReactNode }): React.ReactElement => {
    const {data, status, refetch} = useQuery({
        // Same key as the shared useCapabilitiesSuspenseQuery so both read one cache entry
        queryKey: ["capabilities"],
        queryFn: fetchCapabilities,
        staleTime: Infinity,
    });

    const value = React.useMemo(() => {
        return {
            capabilities: data ?? noCapabilities,
            status: status,
            retry: () => {
                void refetch();
            },
        };
    }, [data, status, refetch]);

    return <CapabilitiesContext.Provider value={value}>{children}</CapabilitiesContext.Provider>;
};

export const useCapabilitiesSupported = (...capabilities: Capability[]): boolean[] => {
    const supported = React.useContext(CapabilitiesContext).capabilities;

    return capabilities.map(capability => {
        return supported.includes(capability);
    });
};

export const useCapabilitiesStatus = (): Omit<CapabilitiesContextValue, "capabilities"> => {
    const {status, retry} = React.useContext(CapabilitiesContext);

    return {status: status, retry: retry};
};
