// @ts-check
import { defineConfig, envField } from "astro/config";
import vercel from "@astrojs/vercel";

export default defineConfig({
  output: "server",
  adapter: vercel(),
  security: { checkOrigin: true },
  env: {
    schema: {
      // Post to Instagram. Optional: without all three the Instagram buttons stay hidden.
      // Meta app > App settings > Basic (app ID and secret); Use cases > Instagram API > API setup with Unified login (configuration ID).
      META_APP_ID: envField.string({ context: "server", access: "secret", optional: true }),
      META_APP_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
      META_LOGIN_CONFIG_ID: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
  vite: {
    build: { cssTarget: ["chrome111", "safari16.4", "ios16.4"] },
  },
});
