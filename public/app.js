const search = document.getElementById("search");
const list = document.getElementById("jobs");
const savedList = document.getElementById("saved");
const results = document.getElementById("results");
const savedStatus = document.getElementById("saved-status");
const notice = document.getElementById("notice");
const template = document.getElementById("job");

let jobs = [];
let saved = [];
let busy = true;
let noticeTimer;

async function request(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function notify(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3000);
}

function jobRow(job, inSavedList) {
  const row = template.content.firstElementChild.cloneNode(true);
  const initials = row.querySelector(".initials");
  initials.textContent = job.company.split(" ").map(word => word[0]).join("");
  initials.dataset.tone = job.company.charCodeAt(0) % 4;
  row.querySelector("h3").textContent = job.title;
  row.querySelector(".company").textContent = job.company + " \u00b7 " + job.location;
  row.querySelector("strong").textContent = "\u20b9" + job.stipend.toLocaleString("en-IN") + " / month";

  const button = row.querySelector("button");
  const selected = !inSavedList && saved.some(item => item.id === job.id);
  const label = inSavedList ? "Remove" : selected ? "Saved" : "Save";
  button.querySelector("span").textContent = label;
  button.setAttribute("aria-label", label + " " + job.title);
  button.classList.toggle("selected", selected);
  button.disabled = busy || selected;
  button.onclick = () => changeSaved(job, inSavedList, button);
  return row;
}

function renderJobs() {
  list.replaceChildren(...jobs.map(job => jobRow(job, false)));
  document.getElementById("count").textContent = jobs.length;
}

function renderSaved() {
  savedList.replaceChildren(...saved.map(job => jobRow(job, true)));
  document.getElementById("total").textContent = saved.length;
  document.getElementById("empty").hidden = saved.length > 0;
  renderJobs();
}

async function changeSaved(job, remove, button) {
  const group = remove ? savedList : list;
  const index = [...group.querySelectorAll("button")].indexOf(button);
  busy = true;
  button.querySelector("span").textContent = remove ? "Removing..." : "Saving...";
  document.querySelectorAll("button").forEach(item => { item.disabled = true; });
  try {
    saved = remove
      ? await request("/api/saved/" + encodeURIComponent(job.id), { method: "DELETE" })
      : await request("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: job.id })
        });
    notify(job.title + (remove ? " removed from saved jobs." : " saved."));
  } catch {
    notify("Could not update saved jobs. Please try again.");
  } finally {
    busy = false;
    renderSaved();
    if (document.activeElement === document.body) {
      const buttons = [...group.querySelectorAll("button")];
      const next = buttons.slice(index).find(item => !item.disabled);
      const previous = buttons.slice(0, index).reverse().find(item => !item.disabled);
      (next || previous || search).focus({ preventScroll: true });
    }
  }
}

async function show() {
  const query = search.value;
  try {
    const matches = await request("/api/jobs?q=" + encodeURIComponent(query));
    if (query !== search.value) return;
    jobs = matches;
    results.textContent = jobs.length ? "" : "No matching jobs. Try another search.";
  } catch {
    if (query !== search.value) return;
    jobs = [];
    results.textContent = "Could not load jobs. Try searching again.";
  }
  renderJobs();
}

search.addEventListener("input", show);
show();
try {
  saved = await request("/api/saved");
  savedStatus.textContent = "";
  busy = false;
  renderSaved();
} catch {
  savedStatus.textContent = "Could not load saved jobs. Reload to try again.";
}
