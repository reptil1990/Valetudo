import React from "react";
import { fetchValetudoVersionInformation } from "@api/client";

const App = (): React.ReactElement => {
    const [version, setVersion] = React.useState<string>("…");

    React.useEffect(() => {
        fetchValetudoVersionInformation().then(
            data => setVersion(data.release),
            () => setVersion("unavailable")
        );
    }, []);

    return (
        <main>
            <h1>Valetudo – New UI</h1>
            <p>Valetudo {version}</p>
        </main>
    );
};

export default App;
