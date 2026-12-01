const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const app = require("../app");

let server;
let baseUrl;

before(
  () =>
    new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    })
);

after(
  () =>
    new Promise((resolve) => {
      server.close(() => resolve());
    })
);

describe("Express app routes", () => {
  it("GET /api/health returns 200 ok", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
  });

  it("rejects unauthenticated requests to protected routes", async () => {
    const res = await fetch(`${baseUrl}/api/complaints`);
    assert.equal(res.status, 401);
  });

  it("POST /api/auth/login validates missing credentials", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
  });
});
