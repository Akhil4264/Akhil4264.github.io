const projects = {
  proxy: {
    title: "Reverse proxy & load balancer",
    body: [
      "A server can miss one health check and be fine a second later. I wanted to keep traffic moving through brief glitches and still take a failing server out of rotation.",
      [
        "Routing requests",
        "I grouped servers by service. For each request, the proxy increments a shared counter and picks the next healthy server in round-robin order. It streams the request and response bodies in both directions.",
      ],
      [
        "Handling failures",
        "The proxy checks each server every ten seconds. After a failed check, it retries at one-second intervals. Three consecutive failures take the server out of rotation. A successful check brings it back.",
      ],
      [
        "Tracing a request",
        "The request log shows which server handled a request, its HTTP status and whether the connection timed out or the client disconnected.",
      ],
    ],
    links: [
      ["Proxy", "proxy-perp"],
      ["Test server", "proxy-tiny-server"],
    ],
  },
  board: {
    title: "Team issue tracker",
    body: [
      "I built a board that shows who owns each issue and where it stands in the team’s workflow. Each card keeps the issue’s details, assignees, and discussion together.",
      [
        "Moving issues",
        "The React board lets teammates reorder cards within a list or move them between lists. When a card is dropped, the app sends its destination and position to the API. RTK Query refreshes the board after the server responds.",
      ],
      [
        "Saving the board",
        "The Node.js API saves the order in MySQL through Prisma. It updates only the positions affected by a move. When a card changes lists, the API closes the gap in the original list, makes room in the destination, and carries over the assignees and comments.",
      ],
    ],
    links: [
      ["Frontend", "jira-clone-frontend"],
      ["Backend", "jira-clone-backend"],
    ],
  },
  recipes: {
    title: "Rapidious recipe search",
    body: [
      "Rapidious helps you find a recipe before you finish typing its name. Pick a suggestion, then narrow the results to dishes you can make with the ingredients you have.",
      [
        "Suggestions as you type",
        "I indexed recipe titles in OpenSearch and built a lightweight Flask endpoint for the suggestion dropdown. It returns up to ten matching titles and uses fuzzy matching so typos like “risoto” can still surface risotto recipes.",
      ],
      [
        "Narrowing the results",
        "The full search requires every selected ingredient to be present and lets you filter by rating, calories, protein, fat, and sodium. You can sort the results by relevance, rating, or a nutrient.",
      ],
    ],
    links: [
      ["Search API", "rapidious_backend"],
      ["Frontend", "rapidious_frontend"],
    ],
  },
  limiter: {
    title: "Distributed rate limiter",
    meta: "Dec 2025 – Jul 2026",
    body: [
      "Suppose three API servers each allow 100 requests per minute. If each server keeps its own count, a single client could make 300 requests. I wanted one limit to follow the client across servers.",
      [
        "Sharing the count",
        "I put Nginx in front of multiple FastAPI instances. Each instance checks the same counter in Redis for the client’s IP address, so switching servers doesn’t reset the allowance.",
      ],
      [
        "Handling a Redis outage",
        "I used Docker Compose to run the services together and configured Redis Sentinel to promote a replica if the primary goes down.",
      ],
    ],
  },
};

const employers = {
  edge: {
    title: "EDGE Industries",
    meta: "Software Engineer · Remote · Oct 2025 – Present",
    body: [
      [
        "Power grid analysis",
        "Each grid simulation used to start a new worker. I kept Python and OpenDSS workers running so they could process one circuit after another. In a 200-job benchmark, throughput increased 6.1×.",
      ],
      [
        "Data pipelines",
        "I removed a slow merge and separated staging from ingestion across seven pipelines. Processing time fell from one hour to 15 minutes. I also distributed writes across three data lakes, keeping retries and duplicate checks in place.",
      ],
      [
        "Overnight processing",
        "I made background queues wait until the data lake was ready, preventing startup failures across more than 30,000 overnight jobs. Moving noncritical metric writes out of the main processing path reduced database resource usage from 100% to 60% during the three-hour window.",
      ],
      [
        "Ingestion APIs",
        "I added shared quotas and request limits to two APIs so bursts of traffic and expensive imports could be throttled with HTTP 429 responses.",
      ],
      [
        "Vendor data",
        "I built a pipeline to standardize feeds from seven vendors and fill gaps across about 60 million rows a day. I also moved roughly 5 GB of daily metric writes from PostgreSQL to the data lake.",
      ],
    ],
  },
  hexagon: {
    title: "Hexagon",
    meta: "Software Developer · Hyderabad · Jan 2025 – Oct 2025",
    body: [
      [
        "Cloud storage SDK",
        "I built cross-platform C++17 components for 13 cloud storage providers. Each provider implemented a common interface, so the three teams using the SDK could add a provider without rewriting their application code.",
      ],
      [
        "Parallel uploads",
        "I split large files into parts and uploaded them concurrently. A 6 GB upload took 2.5 minutes instead of seven. I added progress tracking, retries with backoff and resumable sessions so a lost connection didn’t force a full restart.",
      ],
      [
        "Authentication and testing",
        "I integrated OAuth 2.0 and session recovery for REST and GraphQL APIs. I verified changes with GoogleTest and SonarQube, using TeamCity for continuous integration and CMake and Conan for builds.",
      ],
    ],
  },
};

const dialog = document.querySelector("dialog");
const actions = dialog.querySelector(".actions");
function sourceLink([label, repo]) {
  const link = document.createElement("a");
  link.href = "https://github.com/Akhil4264/" + repo;
  link.target = "_blank";
  link.rel = "noopener";
  link.className = "pill";
  link.append(document.querySelector(".profile svg").cloneNode(true), label);
  return link;
}

function renderSection(item) {
  const [heading, text] = Array.isArray(item) ? item : [null, item];
  const section = document.createElement("div");
  if (heading) {
    const title = document.createElement("h3");
    title.textContent = heading;
    section.append(title);
  }
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  section.append(paragraph);
  return section;
}

document.querySelectorAll(".cover").forEach((cover) => {
  cover.addEventListener("click", () => {
    const work = Boolean(cover.dataset.work);
    const entry = work
      ? employers[cover.dataset.work]
      : projects[cover.dataset.project];
    const kind = work ? "Work experience" : "Project details";
    dialog.querySelector(".kicker").textContent = kind;
    dialog.querySelector("h2").textContent = entry.title;
    const stack = cover.querySelector(".metadata")?.textContent;
    dialog.querySelector(".detail-meta").textContent = [entry.meta, stack]
      .filter(Boolean)
      .join(" · ");
    dialog
      .querySelector(".description")
      .replaceChildren(...entry.body.map(renderSection));
    actions.replaceChildren(...(entry.links || []).map(sourceLink));
    dialog.showModal();
    dialog.querySelector(".detail-panel").scrollTop = 0;
  });
});
// Route the close button, Escape and backdrop through the same exit.
async function dismissDetails(event) {
  event.preventDefault();
  if (!dialog.open || dialog.classList.contains("discarding")) return;
  try {
    if (!motion.matches && typeof tossPaper === "function")
      await tossPaper(dialog);
  } finally {
    dialog.close();
    dialog.classList.remove("discarding");
  }
}
dialog.addEventListener("submit", dismissDetails);
dialog.addEventListener("cancel", dismissDetails);
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    dismissDetails(event);
});

const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
function setMenu(open) {
  menu.setAttribute("aria-expanded", open);
  nav.classList.toggle("visible", open);
}
menu.addEventListener("click", () =>
  setMenu(!nav.classList.contains("visible")),
);
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("visible")) {
    setMenu(false);
    menu.focus();
  }
  if (
    event.key === "Tab" &&
    event.target === menu &&
    !event.shiftKey &&
    nav.classList.contains("visible")
  ) {
    event.preventDefault();
    nav.querySelector("a").focus();
  }
});
document.addEventListener("focusin", (event) => {
  if (!event.target.closest("header")) setMenu(false);
});

// Show the project rows in sequence as they enter the viewport.
const motion = matchMedia("(prefers-reduced-motion: reduce)");
if (!motion.matches && "IntersectionObserver" in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add("entered");
      reveal.unobserve(target);
    }
  });
  document
    .querySelectorAll(".works article")
    .forEach((row) => reveal.observe(row));
}
