import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/AuthContext";
import { App } from "./App";

const queryClient = new QueryClient({
    //creates cache for all queries.
    defaultOptions: {
        queries: {
            retry: 1, //retry once if the query fails
            refetchOnWindowFocus: false, //do not refetch the query when the window is focused
        },
    },
});

createRoot(document.getElementById("root")!).render(
    //createRoot - connects the react virtual dom to real dom.
    //! - non-null assertion operator - tells typescript that the value will not be null or undefined (TRUST ME BRO)
    <StrictMode>
        //strict mode works only in dev mode.it starts the app twice to find
        bugs. it does not affect production build.
        <QueryClientProvider client={queryClient}>
            //provides query client to the app.that components works with only
            one general cache
            <BrowserRouter>
                //it analyze the url and renders the correct component based on
                the route.
                <AuthProvider>
                    //provides auth context to the app. that components can use
                    to get the current user and auth functions.
                    <App />
                </AuthProvider>
            </BrowserRouter>
        </QueryClientProvider>
    </StrictMode>,
);
