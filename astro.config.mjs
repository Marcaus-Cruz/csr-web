// @ts-check
import { defineConfig, envField } from "astro/config";
import vercel from "@astrojs/vercel";

export default defineConfig({
  output: "server",
  adapter: vercel(),
  security: { checkOrigin: true },
  env: {
    schema: {
      // Meta app > Instagram > API setup with Instagram login. Optional: without them the Instagram button stays hidden.
      INSTAGRAM_APP_ID: envField.string({ context: "server", access: "secret", optional: true }),
      INSTAGRAM_APP_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
  vite: {
    build: { cssTarget: ["chrome111", "safari16.4", "ios16.4"] },
  },
});
