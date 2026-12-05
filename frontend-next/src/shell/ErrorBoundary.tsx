import React from "react";
import { CapsuleButton, Tile } from "../components";
import styles from "./ErrorBoundary.module.css";

interface ErrorBoundaryState {
    failed: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
    state: ErrorBoundaryState = {failed: false};

    static getDerivedStateFromError(): ErrorBoundaryState {
        return {failed: true};
    }

    render(): React.ReactNode {
        if (!this.state.failed) {
            return this.props.children;
        }

        return (
            <main className={styles.page}>
                <Tile title="Something went wrong" className={styles.tile}>
                    <p className={styles.text}>The page ran into an unexpected error.</p>
                    <CapsuleButton variant="primary" icon="retry" onClick={() => window.location.reload()}>
                        Reload
                    </CapsuleButton>
                </Tile>
            </main>
        );
    }
}
