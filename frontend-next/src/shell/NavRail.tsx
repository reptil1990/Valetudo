import React from "react";
import { Icon } from "../components";
import { cx } from "../components/cx";
import { GuardedNavLink } from "./NavigationGuard";
import { NavItem, useNavItems } from "./navItems";
import styles from "./NavRail.module.css";

const RailLink = ({item}: { item: NavItem }): React.ReactElement => {
    return (
        <GuardedNavLink
            to={item.to}
            end
            className={({isActive}) => cx(styles.item, isActive && styles.active)}
        >
            <Icon name={item.icon} size={22}/>
            <span className={styles.label}>{item.label}</span>
        </GuardedNavLink>
    );
};

export interface NavRailProps {
    beforeMore?: React.ReactNode;
}

export const NavRail = ({beforeMore}: NavRailProps): React.ReactElement => {
    const items = useNavItems("rail");
    const main = items.slice(0, -1);
    const more = items[items.length - 1];

    return (
        <nav aria-label="Main" className={styles.rail}>
            {main.map(item => <RailLink key={item.to} item={item}/>)}
            <span className={styles.spacer}/>
            {beforeMore}
            <RailLink item={more}/>
        </nav>
    );
};
