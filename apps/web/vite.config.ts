import { defineConfig } from "vite";
import react from "@vitejs/plugin-react"; //vite for react

export default defineConfig({
    plugins: [react()], //react plugin for vite
    server: { port: 5173, strictPort: true }, //strictport means if the port is already in use,we use cannot use another port. it will throw an error.
});
