import vercel from "@astrojs/vercel";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://valentinperez.com",
  // Pages are built ahead of time, except the writing pages: those ask Wide Angle Life for posts when read.
  adapter: vercel(),
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  devToolbar: { enabled: false },
  markdown: { shikiConfig: { themes: { light: "github-light", dark: "github-dark" } } },
});
