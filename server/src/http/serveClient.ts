import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function shouldServeClient(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.SERVE_CLIENT === "0") return false;
  if (env.SERVE_CLIENT === "1") return true;
  if (env.NODE_ENV === "production") return true;
  return env.npm_lifecycle_event === "start";
}

export function clientDistDirectory(moduleUrl = import.meta.url): string {
  return path.resolve(path.dirname(fileURLToPath(moduleUrl)), "../../../client/dist");
}

export function assertClientBuild(directory: string): void {
  const indexHtml = path.join(directory, "index.html");
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`Client build not found at ${indexHtml}. Run npm run build from the repository root.`);
  }
}
