import { useMediaQuery } from "./useMediaQuery";

// The classic UI's `sm` breakpoint
export const useIsDesktop = (): boolean => {
    return useMediaQuery("(min-width: 750px)");
};
