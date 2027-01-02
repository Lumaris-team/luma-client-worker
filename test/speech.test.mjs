import test from "node:test";
import assert from "node:assert/strict";
import "./resolve.mjs";

const { default: worker } = await import("../src/index.ts");

test("remote Luma speech is gone and never calls the AI service", async () => {
  let aiCalls = 0;
  const response = await worker.fetch(new Request("https://luma.test/speak", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Bonjour." }),
  }), { AI_CLIENT: { fetch: async () => { aiCalls++; return Response.json({}); } } }, {});

  assert.equal(response.status, 404);
  assert.equal(aiCalls, 0);
});
