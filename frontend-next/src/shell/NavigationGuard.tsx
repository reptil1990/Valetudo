import React from "react";
import { NavLink, NavLinkProps, useLocation, useNavigate } from "react-router-dom";
import { UnsavedChangesSheet } from "../map/edit/UnsavedChangesSheet";

type Guard = () => boolean;
type Navigation = () => void;

interface NavigationGuardValue {
    register: (guard: Guard) => () => void;
    isBlocked: () => boolean;
    /** Navigates at once, or once the user chose to discard the unsaved changes */
    confirm: (navigation: Navigation) => void;
}

// Outside a provider nothing is guarded
const NavigationGuardContext = React.createContext<NavigationGuardValue>({
    register: () => {
        return () => undefined;
    },
    isBlocked: () => false,
    confirm: navigation => {
        navigation();
    },
});

interface HistoryEntry {
    state: unknown;
    href: string;
}

let popStateHandler: ((event: PopStateEvent) => void) | null = null;

// Added on import, before any router exists: Chrome calls window listeners in the order they were added
window.addEventListener("popstate", event => {
    popStateHandler?.(event);
}, {capture: true});

/*
 * HashRouter has no useBlocker. Links in the shell ask before they navigate. A browser back/forward or a typed hash is
 * hidden from the router and undone by pushing the page's entry again, which needs no knowledge of the history's order.
 */
export const NavigationGuardProvider = ({children}: { children: React.ReactNode }): React.ReactElement => {
    const location = useLocation();
    const guards = React.useRef(new Set<Guard>());
    const [pending, setPending] = React.useState<Navigation | null>(null);
    // A confirmed navigation is under way and must pass, even while the page still reports unsaved changes
    const leaving = React.useRef(false);
    const current = React.useRef<HistoryEntry | null>(null);

    const isBlocked = React.useCallback((): boolean => {
        return !leaving.current && [...guards.current].some(guard => guard());
    }, []);

    const confirm = React.useCallback((navigation: Navigation): void => {
        if (isBlocked()) {
            setPending(() => navigation);
        } else {
            navigation();
        }
    }, [isBlocked]);

    const register = React.useCallback((guard: Guard) => {
        guards.current.add(guard);

        return () => {
            guards.current.delete(guard);
        };
    }, []);

    React.useEffect(() => {
        leaving.current = false;
        current.current = {state: window.history.state, href: window.location.href};
    }, [location]);

    React.useEffect(() => {
        const handler = (event: PopStateEvent): void => {
            const previous = current.current;

            if (previous === null || window.location.href === previous.href || !isBlocked()) {
                return;
            }

            event.stopImmediatePropagation();
            window.history.pushState(previous.state, "", previous.href);
            setPending(() => () => {
                window.history.back();
            });
        };

        popStateHandler = handler;

        return () => {
            if (popStateHandler === handler) {
                popStateHandler = null;
            }
        };
    }, [isBlocked]);

    const value = React.useMemo(() => {
        return {register: register, isBlocked: isBlocked, confirm: confirm};
    }, [register, isBlocked, confirm]);

    return (
        <NavigationGuardContext.Provider value={value}>
            {children}
            <UnsavedChangesSheet
                open={pending !== null}
                onStay={() => {
                    setPending(null);
                }}
                onDiscard={() => {
                    const navigation = pending;

                    setPending(null);
                    leaving.current = true;
                    navigation?.();
                }}
            />
        </NavigationGuardContext.Provider>
    );
};

// Asks before the user leaves the page while hasUnsavedChanges() is true; the page's own navigation goes through the returned function
export const useNavigationGuard = (hasUnsavedChanges: () => boolean): ((navigation: Navigation) => void) => {
    const {register, confirm} = React.useContext(NavigationGuardContext);
    const latest = React.useRef(hasUnsavedChanges);

    React.useEffect(() => {
        latest.current = hasUnsavedChanges;
    });

    React.useEffect(() => {
        return register(() => latest.current());
    }, [register]);

    return confirm;
};

export const GuardedNavLink = ({to, ...props}: NavLinkProps & { to: string }): React.ReactElement => {
    const {isBlocked, confirm} = React.useContext(NavigationGuardContext);
    const navigate = useNavigate();

    return (
        <NavLink
            {...props}
            to={to}
            onClick={event => {
                const opensElsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

                if (!opensElsewhere && isBlocked()) {
                    event.preventDefault();
                    confirm(() => {
                        navigate(to);
                    });
                }
            }}
        />
    );
};
