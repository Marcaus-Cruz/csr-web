// @ts-check
import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

export default defineConfig({
  output: "server",
  adapter: vercel(),
  security: { checkOrigin: true },
  vite: {
    build: { cssTarget: ["chrome111", "safari16.4", "ios16.4"] },
  },
});
