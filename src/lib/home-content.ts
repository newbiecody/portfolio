export interface Link {
  text: string;
  /** Starts with "/" for pages on this site. */
  href: string;
}

export interface Entry {
  name: string;
  meta: string;
  text: string;
  links?: Link[];
  /** Screen recording, for projects whose code is private. */
  video?: string;
}

export const jobs: Entry[] = [
  {
    name: "Vistra",
    meta: "Full-stack engineer, March 2026 to now",
    text: "I build internal AI tools, including custom MCP servers for coding agents. Next.js, Node.js and Amazon Bedrock.",
  },
  {
    name: "DCS Card Center",
    meta: "Full-stack engineer, March 2025 to March 2026",
    text: "I took a busy API from 1–2 minutes to under 1 second, and automated card add-ons and fee waivers, which cut agents’ manual work by about 80%. TypeScript, Spring Boot, PostgreSQL and Redis.",
    links: [{ text: "How the query got fast", href: "/crm-query" }],
  },
  {
    name: "Kiteworks",
    meta: "Software engineer, May 2022 to January 2025",
    text: "I built compliance dashboards in React and TypeScript, fixed vulnerable frontend dependencies, and found privilege-escalation and access-control bugs in internal bug bashes.",
  },
  {
    name: "ST Engineering",
    meta: "Software engineer intern, January to May 2021",
    text: "I cut an automation job from 10 minutes to 1–2 minutes with Python.",
  },
];

export const projects: Entry[] = [
  {
    name: "Parking Arrival Prediction",
    meta: "TypeScript, Node, Postgres and a Telegram bot",
    text: "Tells you whether a Singapore carpark will still have space when you get there. It logs the feeds every five minutes, and only answers for a carpark once its predictions pass a backtest.",
    links: [
      { text: "Try the bot", href: "https://t.me/sgcarparkpredict_bot" },
      { text: "Read the case study", href: "/carpark" },
    ],
  },
  {
    name: "Hello Again",
    meta: "Vue 3, Spring Boot and PostgreSQL",
    text: "A portal where merchants manage inventory and employees and see their analytics.",
    video: "/images/hello-again.mp4",
  },
  {
    name: "Audio Transcriber",
    meta: "React, FastAPI, Redis and Whisper",
    text: "Upload audio, get text back. Each file is transcribed in the background through a Redis queue.",
    links: [{ text: "See the code", href: "https://github.com/newbiecody/transcriber-app" }],
  },
];

export const aiPractices = [
  "I write the tests from the spec before an agent writes any code.",
  "Agents stop and ask when something is unclear.",
  "I pick models with their cost in mind.",
  "I check a deploy on the live site, not in the agent’s report.",
];

export const noteGroups = [
  {
    label: "On Flatlas",
    notes: [
      {
        href: "/viewport-limit",
        title: "The LIMIT that hid part of the map",
        blurb:
          "A row cap was dropping whole blocks. Ranking within each block first kept them all.",
      },
      {
        href: "/transit-routing",
        title: "The crow beat the commuter",
        blurb: "Real transit routes added almost nothing over straight-line distance.",
      },
      {
        href: "/price-model-v3",
        title: "Every change had to prove itself",
        blurb: "How the price model’s average error fell from 6.3% to 5.6%.",
      },
      {
        href: "/flatlas-tour",
        title: "The tour I built, measured and removed",
        blurb: "Taken on 4 of 99 visits.",
      },
      {
        href: "/real-price-peaks",
        title: "Do HDB towns beat their 1990s peaks?",
        blurb: "Each town’s real price per square metre against its late-1990s peak.",
      },
    ],
  },
  {
    label: "On engineering",
    notes: [
      {
        href: "/crm-query",
        title: "Two minutes to under a second",
        blurb: "Narrowing the data before the joins fixed a slow API.",
      },
      {
        href: "/lambda-checklist",
        title: "Four checks from Cloudflare’s postmortem",
        blurb: "What I now check in Lambda and TypeScript code.",
      },
      {
        href: "/release-cooldown",
        title: "A cooldown for new releases",
        blurb: "Why a signed package can still be malware, and the setting that helps.",
      },
      {
        href: "/local-coding-models",
        title: "Two local models, 30 of my commits",
        blurb: "One solved 29 of 30 on a 24 GB Mac. The other solved 26.",
      },
      {
        href: "/webmcp",
        title: "Evaluating WebMCP for design QA",
        blurb: "Why it didn’t fit design checks in CI, and where it does.",
      },
    ],
  },
];

export const contacts: Link[] = [
  { text: "dansonkang@gmail.com", href: "mailto:dansonkang@gmail.com" },
  { text: "LinkedIn", href: "https://www.linkedin.com/in/danson-kang-30829078/" },
  { text: "GitHub", href: "https://github.com/newbiecody" },
  { text: "Résumé", href: "/resume" },
];
