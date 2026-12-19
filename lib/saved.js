import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findJob } from "./jobs.js";

export function savedJobs(file = fileURLToPath(new URL("../saved.json", import.meta.url))) {
  function readIds() {
    try {
      return new Set(JSON.parse(readFileSync(file, "utf8")));
    } catch (error) {
      if (error.code === "ENOENT") return new Set();
      throw error;
    }
  }

  // Keep this tiny read-modify-write synchronous so requests cannot interleave.
  function update(jobs, id, save) {
    const ids = readIds();
    if (ids.has(id) !== save) {
      if (save) ids.add(id);
      else ids.delete(id);
      writeFileSync(file + ".tmp", JSON.stringify([...ids]));
      renameSync(file + ".tmp", file);
    }
    return resolveJobs(jobs, ids);
  }

  function resolveJobs(jobs, ids) {
    return [...ids].map(id => findJob(jobs, id)).filter(Boolean);
  }

  return { list: jobs => resolveJobs(jobs, readIds()), update };
}
