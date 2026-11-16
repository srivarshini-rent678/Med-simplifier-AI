import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // During development, API calls go to the FastAPI backend (uvicorn on port 8000).
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
