import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BlobsServer } from "@netlify/blobs/server";

const token = "test";
const LESSON = "2027-01-04-maths-1";
let server, progress, results;

before(async () => {
  server = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), "blobs-")), token });
  const { port } = await server.start();
  const url = `http://localhost:${port}`;
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
    JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: "site", token }),
  ).toString("base64");
  process.env.TEACHER_CODE = "chilli code";
  globalThis.Netlify = { env: { get: (k) => process.env[k] } };
  progress = (await import("../netlify/functions/progress.mts")).default;
  results = (await import("../netlify/functions/results.mts")).default;
});
after(() => server.stop());

const production = { deploy: { context: "production" } };
const save = (body, ctx = production) =>
  progress(new Request("http://x/api/progress", { method: "POST", body: JSON.stringify(body) }), ctx);
const teacher = (method = "GET", query = "", code = "chilli code", ctx = production) =>
  results(new Request(`http://x/api/results?week=2027-01-04${query}`, {
    method, headers: { "x-teacher-code": encodeURIComponent(code) },
  }), ctx);
const listed = async (ctx) => (await (await teacher("GET", "", undefined, ctx)).json()).done;

test("saves, merges spellings of a name, undoes and removes", async () => {
  await save({ name: " Mia  T ", lesson: LESSON, level: "mild", done: true });
  await save({ name: "mia t", lesson: LESSON, level: "mild", done: true });
  await save({ name: "Đức", lesson: LESSON, level: "hot", done: true });
  assert.deepEqual((await listed()).sort((a, b) => a.level < b.level ? 1 : -1), [
    { lesson: LESSON, level: "mild", name: "mia t" },
    { lesson: LESSON, level: "hot", name: "đức" },
  ]);
  await save({ name: "Mia T", lesson: LESSON, level: "mild", done: false });
  assert.equal((await listed()).length, 1);
  await teacher("DELETE", `&name=${encodeURIComponent("đức")}`);
  assert.deepEqual(await listed(), []);
});

test("rejects bad names, unknown lessons and wrong codes", async () => {
  for (const bad of [{ name: "" }, { name: "a/b" }, { name: "x".repeat(31) }, { lesson: "nope" }, { level: "extreme" }, { done: 1 }]) {
    assert.equal((await save({ name: "Mia", lesson: LESSON, level: "mild", done: true, ...bad })).status, 400);
  }
  assert.equal((await teacher("GET", "", "wrong")).status, 401);
  assert.equal((await teacher("DELETE", "&name=mia", "")).status, 401);
});

test("previews don't touch the real results", async () => {
  const preview = { deploy: { context: "deploy-preview" } };
  await save({ name: "Test", lesson: LESSON, level: "mild", done: true }, preview);
  assert.equal((await listed(preview)).length, 1);
  assert.equal((await listed()).length, 0);
});
