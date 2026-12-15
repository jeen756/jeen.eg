import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker/index.mjs";

test("Cloudflare Worker serves static routes through the ASSETS binding", async () => {
  const response = await worker.fetch(
    new Request("https://jeen-eg.example/checkout"),
    {
      ASSETS: {
        fetch: async (request) =>
          new Response(new URL(request.url).pathname, { status: 200 }),
      },
    },
  );

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "/checkout");
});

test("Cloudflare Worker sends the store API route to the backend handler", async () => {
  const response = await worker.fetch(
    new Request("https://jeen-eg.example/api/store", {
      method: "POST",
      body: JSON.stringify({ action: "quote", p: {} }),
    }),
    {},
  );

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: "Checkout is not configured",
  });
});

test("Cloudflare Worker rejects unsupported API routes", async () => {
  const response = await worker.fetch(
    new Request("https://jeen-eg.example/api/unknown"),
    {},
  );

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: "API endpoint not found",
  });
});

test("Cloudflare Worker rejects non-POST store API requests", async () => {
  const response = await worker.fetch(
    new Request("https://jeen-eg.example/api/store"),
    {},
  );

  assert.equal(response.status, 405);
  assert.deepEqual(await response.json(), { error: "POST required" });
});
