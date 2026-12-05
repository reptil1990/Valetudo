import React from "react";
import { NavLink } from "react-router-dom";
import { Icon } from "../components";
import { cx } from "../components/cx";
import { useNavItems } from "./navItems";
import styles from "./TabBar.module.css";

export const TabBar = (): React.ReactElement => {
    const items = useNavItems("tabbar");

    return (
        <nav aria-label="Main" className={styles.bar}>
            {items.map(item => (
                <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={({isActive}) => cx(styles.tab, isActive && styles.active)}
                >
                    <Icon name={item.icon} size={22}/>
                    <span className={styles.label}>{item.label}</span>
                </NavLink>
            ))}
        </nav>
    );
};
