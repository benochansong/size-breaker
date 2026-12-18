import { defineConfig } from "vite";

// The release verifier writes an exclusive ZIP and extracts another index.html.
// Neither operation should reload the running game or its test sessions.
export default defineConfig({
  server: { watch: { ignored: ["**/.qa/**", "**/release/**"] } },
});
