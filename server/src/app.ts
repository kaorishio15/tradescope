import path from "node:path";
import cors from "cors";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { createRepository } from "./data/createRepository";
import { HttpError } from "./http/errors";
import { assertClientBuild, clientDistDirectory, shouldServeClient } from "./http/serveClient";
import { createRouter } from "./routes/createRouter";

export async function createApp() {
  const repo = await createRepository();
  const app = express();
  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(createRouter(repo));

  if (shouldServeClient()) {
    const clientDist = clientDistDirectory();
    assertClientBuild(clientDist);
    mountClient(app, clientDist);
    console.log(`Serving the website from ${clientDist}`);
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Unexpected server error." });
  });
  return app;
}

function mountClient(app: Express, clientDist: string) {
  const indexHtml = path.join(clientDist, "index.html");
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (path.posix.basename(req.path).includes(".")) {
      res.status(404).type("text").send("Not found.");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml, (error) => {
      if (error) next(error);
    });
  });
}
