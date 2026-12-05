import React from "react";
import { cx } from "./cx";
import styles from "./Skeleton.module.css";

export interface SkeletonProps {
    height: number | string;
    className?: string;
}

export const Skeleton = ({height, className}: SkeletonProps): React.ReactElement => {
    return <div className={cx(styles.skeleton, className)} style={{height: height}} aria-hidden="true"/>;
};
