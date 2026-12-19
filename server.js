// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { savedJobs } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

export function createApp(savedFile) {
  const saved = savedJobs(savedFile);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/saved") {
        return sendJson(res, 200, saved.list(await loadJobs()));
      }

      const save = req.method === "POST" && url.pathname === "/api/saved";
      const remove = req.method === "DELETE" && url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (save || remove) {
        let id;
        if (save) {
          let body = "";
          req.setEncoding("utf8");
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 4096) return sendJson(res, 413, { error: "Request too large" });
          }
          try {
            id = JSON.parse(body)?.jobId;
          } catch {
            return sendJson(res, 400, { error: "Expected valid JSON" });
          }
          if (typeof id !== "string" || !id.trim()) {
            return sendJson(res, 400, { error: "jobId must be a non-empty string" });
          }
        } else {
          id = remove[1];
        }

        const jobs = await loadJobs();
        if (!findJob(jobs, id)) return sendJson(res, 404, { error: "Unknown job ID" });
        return sendJson(res, 200, saved.update(jobs, id, save));
      }
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createApp();
  server.on("error", error => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is in use. If the board is already running, open http://localhost:${PORT}`);
      console.error("Otherwise, stop the other server with Ctrl+C in its terminal and retry npm start.");
    } else {
      console.error("Could not start the job board:", error.message);
    }
    process.exitCode = 1;
  });
  server.listen(PORT, () => console.log(`Job board on http://localhost:${server.address().port}`));
}
