import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createApp } from "../server.js";
import { loadJobs } from "../lib/jobs.js";

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "board-"));
  let server;
  async function start() {
    if (server) await new Promise(resolve => server.close(resolve));
    server = createApp(join(dir, "saved.json")).listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  await start();

  async function request(method = "GET", path = "", body, status = 200) {
    const url = `http://127.0.0.1:${server.address().port}/api/saved${path}`;
    const response = await fetch(url, { method, body, headers: { "Content-Type": "application/json" } });
    assert.equal(response.status, status);
    return response.json();
  }
  return {
    get: () => request(),
    save: id => request("POST", "", JSON.stringify({ jobId: id })),
    remove: id => request("DELETE", "/" + id),
    restart: start,
    request
  };
}

test("saves once, returns full jobs and persists saves and removals across restarts", async t => {
  const api = await setup(t);
  const [first, second] = await loadJobs();
  assert.deepEqual(await api.get(), []);
  assert.deepEqual(await api.save(second.id), [second]);
  await api.save(second.id);
  await api.save(first.id);
  await api.restart();
  assert.deepEqual(await api.get(), [second, first]);
  assert.deepEqual(await api.remove(second.id), [first]);
  await api.restart();
  assert.deepEqual(await api.get(), [first]);
  await api.remove(first.id);
  assert.deepEqual(await api.get(), []);
});

test("overlapping saves keep both jobs without duplicates", async t => {
  const api = await setup(t);
  await Promise.all(["j2", "j1", "j2"].map(api.save));
  assert.deepEqual((await api.get()).map(job => job.id).sort(), ["j1", "j2"]);
});

test("unknown IDs return 404 without changing the list", async t => {
  const api = await setup(t);
  const before = await api.save("j1");
  const error = { error: "Unknown job ID" };
  assert.deepEqual(await api.request("POST", "", '{"jobId":"missing"}', 404), error);
  assert.deepEqual(await api.request("DELETE", "/missing", undefined, 404), error);
  assert.deepEqual(await api.get(), before);
});

test("rejects malformed JSON and invalid jobId values", async t => {
  const api = await setup(t);
  for (const body of ["{", "null", "{}", '{"jobId":42}', '{"jobId":" "}']) {
    const result = await api.request("POST", "", body, 400);
    assert.match(result.error, /JSON|jobId/);
  }
  assert.deepEqual(await api.get(), []);
});

test("removing twice is harmless and saving again puts the job last", async t => {
  const api = await setup(t);
  const [first, second] = await loadJobs();
  await api.save(first.id);
  await api.save(second.id);
  await api.remove(first.id);
  assert.deepEqual(await api.remove(first.id), [second]);
  assert.deepEqual(await api.save(first.id), [second, first]);
});

test("an oversized request leaves existing saves intact", async t => {
  const api = await setup(t);
  const before = await api.save("j1");
  const body = JSON.stringify({ jobId: "j2", extra: "x".repeat(5000) });
  const result = await api.request("POST", "", body, 413);
  assert.match(result.error, /too large/i);
  assert.deepEqual(await api.get(), before);
});
