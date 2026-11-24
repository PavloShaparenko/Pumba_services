import { createServer } from "node:http";

import { handleRequest } from "./pipeline";

export function createHttpServer() {
    return createServer((req, res) => {
        void handleRequest(req, res);
    });
}
