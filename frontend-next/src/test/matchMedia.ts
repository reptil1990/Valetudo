type Listener = (event: MediaQueryListEvent) => void;

const state = new Map<string, boolean>();
const listeners = new Map<string, Set<Listener>>();

export const mockMatchMedia = (queries: Record<string, boolean> = {}): void => {
    state.clear();
    listeners.clear();
    Object.entries(queries).forEach(([query, matches]) => {
        state.set(query, matches);
    });

    window.matchMedia = (query: string): MediaQueryList => {
        const set = listeners.get(query) ?? new Set<Listener>();
        listeners.set(query, set);

        return {
            get matches() {
                return state.get(query) ?? false;
            },
            media: query,
            onchange: null,
            addEventListener: (_type: string, listener: Listener) => {
                set.add(listener);
            },
            removeEventListener: (_type: string, listener: Listener) => {
                set.delete(listener);
            },
            addListener: (listener: Listener) => {
                set.add(listener);
            },
            removeListener: (listener: Listener) => {
                set.delete(listener);
            },
            dispatchEvent: () => {
                return false;
            },
        } as unknown as MediaQueryList;
    };
};

export const setMediaQuery = (query: string, matches: boolean): void => {
    state.set(query, matches);
    listeners.get(query)?.forEach(listener => {
        listener({matches: matches, media: query} as MediaQueryListEvent);
    });
};
