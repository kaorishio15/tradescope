import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { clientDistDirectory, shouldServeClient } from "./serveClient";

test("production and npm start serve the built website", () => {
  assert.equal(shouldServeClient({ NODE_ENV: "production" }), true);
  assert.equal(shouldServeClient({ npm_lifecycle_event: "start" }), true);
  assert.equal(shouldServeClient({ SERVE_CLIENT: "1" }), true);
});

test("the client directory is the Vite build output", () => {
  const directory = clientDistDirectory();
  assert.equal(directory.endsWith(`${path.sep}client${path.sep}dist`), true);
});

test("development keeps the API separate from the Vite server", () => {
  assert.equal(shouldServeClient({}), false);
  assert.equal(shouldServeClient({ npm_lifecycle_event: "dev" }), false);
  assert.equal(shouldServeClient({ NODE_ENV: "production", SERVE_CLIENT: "0" }), false);
  assert.equal(shouldServeClient({ npm_lifecycle_event: "start", SERVE_CLIENT: "0" }), false);
});
