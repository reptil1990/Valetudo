import React from "react";
import { NavLink } from "react-router-dom";
import { Icon } from "../components";
import { cx } from "../components/cx";
import { NavItem, useNavItems } from "./navItems";
import styles from "./NavRail.module.css";

const RailLink = ({item}: { item: NavItem }): React.ReactElement => {
    return (
        <NavLink
            to={item.to}
            end
            className={({isActive}) => cx(styles.item, isActive && styles.active)}
        >
            <Icon name={item.icon} size={22}/>
            <span className={styles.label}>{item.label}</span>
        </NavLink>
    );
};

export const NavRail = (): React.ReactElement => {
    const items = useNavItems("rail");
    const main = items.slice(0, -1);
    const more = items[items.length - 1];

    return (
        <nav aria-label="Main" className={styles.rail}>
            {main.map(item => <RailLink key={item.to} item={item}/>)}
            <span className={styles.spacer}/>
            <RailLink item={more}/>
        </nav>
    );
};
