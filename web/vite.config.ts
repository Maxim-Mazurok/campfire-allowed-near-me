import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";

const parsePort = (value: string | undefined, fallback: number) => {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const webPort = parsePort(process.env.WEB_PORT, 5173);
const previewPort = parsePort(process.env.WEB_PREVIEW_PORT, 4173);
const strictPort = process.env.VITE_STRICT_PORT === "1";
const require = createRequire(__filename);

const resolveInstalledNodeModulesDir = () => {
  try {
    const vitePackageJsonPath = require.resolve("vite/package.json");
    return resolve(dirname(vitePackageJsonPath), "..");
  } catch {
    return null;
  }
};

const fsAllow = [
  searchForWorkspaceRoot(process.cwd()),
  resolve(process.cwd(), "node_modules"),
  resolveInstalledNodeModulesDir()
].filter((value): value is string => value !== null);

export default defineConfig(({ mode }) => ({
  // Use the same URL for the HTML preload and the query, including custom deployments.
  define: {
    "import.meta.env.VITE_SNAPSHOT_URL": JSON.stringify(
      loadEnv(mode, resolve("web")).VITE_SNAPSHOT_URL || "/forests-snapshot.json"
    )
  },
  root: "web",
  plugins: [react({}), {
    name: "local-interstate-declarations",
    configureServer(server) {
      server.middlewares.use("/api/queensland", async (_req, res, next) => {
        try {
          const { fetchQueensland } = await import("../pipeline/state-providers/qld/live.js");
          const feed = await fetchQueensland();
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(JSON.stringify(feed));
        } catch (error) { next(error); }
      });
      server.middlewares.use("/api/victoria", async (_req, res, next) => {
        try {
          const { fetchCfaFireBans } = await import("../pipeline/state-providers/vic/fire-ban-provider.js");
          const feed = await fetchCfaFireBans();
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(JSON.stringify({
            fetchedAt: feed.fetchedAt, publishedAt: feed.publishedAt,
            districts: Object.fromEntries(feed.districts.map(d => [d.name, d.banStatus]))
          }));
        } catch (error) { next(error); }
      });
    }
  }],
  server: {
    port: webPort,
    strictPort,
    fs: {
      allow: fsAllow
    },
    proxy: {
      "/api/routes": {
        target: "http://localhost:8787",
        changeOrigin: true
      }
    }
  },
  preview: {
    port: previewPort
  },
  build: {
    outDir: "../dist/web",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // The map is part of the first view. Keep Leaflet eager and independently cacheable.
        manualChunks: { leaflet: ["leaflet"] }
      }
    }
  }
}));
