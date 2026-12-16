import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// node_modules and the app's .env sit one level up. npm runs this from frontend/.
const root = join(process.cwd(), "..");
const env = join(root, ".env");
if (existsSync(env)) process.loadEnvFile(env);

const config: NextConfig = {
  turbopack: { root },
  outputFileTracingRoot: root,
};
export default config;
