import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import App from "../../App";

export { resetResponses, responses, unlisted } from "./apiStub";

export const renderApp = (path: string): QueryClient => {
    window.location.hash = `#${path}`;
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});

    render(<App queryClient={queryClient}/>);

    return queryClient;
};
