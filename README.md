# Internship board

A small job board with fictional companies and internships.

## Run and test

Use Node.js 20 or newer. No package installation is needed.

- Run `npm start` and open http://localhost:3000.
- Run `npm test` in another terminal. The Node test runner uses temporary files
  for API tests, so your saved jobs stay untouched.
- Stop the server with Ctrl+C. If port 3000 is busy, check whether the board
  is already open there. To use a different port in PowerShell, run
  `$env:PORT = "3001"` followed by `npm start` and open http://localhost:3001.

## Saved jobs

Select **Save** on a listing. It appears once under **Saved jobs** and stays
there while you search, reload the page, or restart the server. Select
**Remove** to take it off the list. The job remains available to save again.

To check the feature, save Data Analyst Intern and search for Pune. Only
Frontend Developer Intern should match, while Data Analyst Intern stays in
Saved jobs. Reload, remove the saved job and reload again to see an empty list.

### API

- `GET /api/saved` lists saved jobs in the order they were saved.
- `POST /api/saved` accepts JSON such as `{"jobId":"j2"}`.
- `DELETE /api/saved/j2` removes that job.

All three return the current list of full jobs on success. Invalid JSON or a
missing, blank or non-string jobId returns 400. Unknown job IDs return 404.
Requests with bodies over 4,096 characters return 413.

### Design and limitations

**Decision.** The server stores only unique IDs in `saved.json`, created on
the first save. Reading the details from `jobs.json` means an updated stipend
also appears in saved jobs. The small file is updated synchronously to keep
overlapping requests from losing changes in a single server process. This
blocks other requests briefly, so it suits this eight-job demo. The server
writes a temporary file first and renames it after the write succeeds.

**Next step.** Everyone using this server shares one list. Before deploying
to multiple students, give each student a private list tied to their account.

**Tool use.** OpenAI Codex wrote the saved jobs API, file storage, page changes,
new tests and this README. It extended the supplied server and reused the
original job data, search helpers and starter tests. A second pass added
save and removal confirmations, keyboard focus handling, a clearer startup
error, and tests for repeated removal and oversized requests.
"# job-board-starter" 
