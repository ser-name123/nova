export type ProjectStatus = "Planning" | "In Progress" | "Under Review" | "Completed";
export type ProjectTask = {
  name: string;
  done: boolean;
  assignee?: string;
  hours?: number;
};
export type ProjectPriority = "High" | "Medium" | "Low";

export type ProjectRecord = {
  id: string;
  title: string;
  client: string;
  due: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  budget: number;
  team: string[];
  category: string;
  tasks: ProjectTask[];
  startDate: string;
};

const mk = (items: string[], doneCount: number): ProjectTask[] =>
  items.map((name, i) => ({ name, done: i < doneCount }));

export const SEED_PROJECTS: ProjectRecord[] = [
  { id: "PRJ-201", title: "Corporate Next.js Website Redesign", client: "Apex Infra Pvt Ltd", due: "15 Dec", status: "In Progress", priority: "High", budget: 2.4, team: ["AS", "VP"], category: "Website Development", tasks: mk(["Discovery", "Wireframes", "UI Design", "Development", "QA", "Launch"], 4), startDate: "10 Nov" },
  { id: "PRJ-202", title: "Technical SEO & Schema Audit", client: "Apex Infra Pvt Ltd", due: "20 Oct", status: "Completed", priority: "Medium", budget: 0.85, team: ["NK"], category: "SEO Campaign", tasks: mk(["Technical Audit", "Keyword Research", "On-Page", "Launch"], 4), startDate: "01 Oct" },
  { id: "PRJ-203", title: "Multi-City GMB & Local SEO", client: "Verve Healthcare", due: "18 Dec", status: "Under Review", priority: "Medium", budget: 1.8, team: ["NK", "IR"], category: "SEO Campaign", tasks: mk(["Technical Audit", "GMB Optimization", "Citations", "Reporting"], 3), startDate: "20 Oct" },
  { id: "PRJ-204", title: "Clinic Search Ads Setup", client: "Verve Healthcare", due: "10 Nov", status: "Completed", priority: "High", budget: 1.2, team: ["VP"], category: "Paid Ads", tasks: mk(["Account Setup", "Keywords", "Ad Copy", "Launch"], 4), startDate: "15 Oct" },
  { id: "PRJ-205", title: "Q4 Meta & Catalog ROAS Scale", client: "Kroma Apparel", due: "22 Dec", status: "In Progress", priority: "High", budget: 3.1, team: ["VP", "SQ"], category: "Paid Ads", tasks: mk(["Account Setup", "Catalog Feed", "Creatives", "Optimization"], 2), startDate: "01 Nov" },
  { id: "PRJ-206", title: "Klaviyo Retention Email Flows", client: "Kroma Apparel", due: "05 Nov", status: "Completed", priority: "Medium", budget: 0.9, team: ["SQ"], category: "Paid Ads", tasks: mk(["Audit", "Welcome Flow", "Cart Abandonment", "Live"], 4), startDate: "05 Oct" },
  { id: "PRJ-207", title: "B2B LinkedIn Lead Funnel", client: "FinEdge Advisory", due: "28 Dec", status: "Planning", priority: "Medium", budget: 1.5, team: ["AS", "NK"], category: "Paid Ads", tasks: mk(["Audience Research", "Creatives", "Launch", "Reporting"], 1), startDate: "25 Nov" },
  { id: "PRJ-208", title: "Portfolio Website & Branding Kit", client: "Bloom Interiors", due: "12 Nov", status: "Completed", priority: "Medium", budget: 1.4, team: ["SQ"], category: "Website Development", tasks: mk(["Brand Kit", "UI Design", "Web Build", "Launch"], 4), startDate: "02 Oct" },
  { id: "PRJ-209", title: "Local Pune SEO Sprint", client: "Bloom Interiors", due: "19 Dec", status: "In Progress", priority: "Low", budget: 0.6, team: ["NK"], category: "SEO Campaign", tasks: mk(["Keyword Plan", "On-Page", "Backlinks"], 2), startDate: "15 Nov" },
  { id: "PRJ-210", title: "Global SaaS Authority Backlinks", client: "CloudPulse SaaS", due: "30 Dec", status: "In Progress", priority: "High", budget: 2.8, team: ["NK", "AS"], category: "SEO Campaign", tasks: mk(["Content Hub", "PR Outreach", "Guest Posts", "Reporting"], 2), startDate: "01 Nov" },
  { id: "PRJ-211", title: "Technical Docs SEO Overhaul", client: "CloudPulse SaaS", due: "18 Oct", status: "Completed", priority: "High", budget: 1.6, team: ["NK"], category: "SEO Campaign", tasks: mk(["Crawl Audit", "IA Redesign", "Schema", "Deploy"], 4), startDate: "15 Sep" },
  { id: "PRJ-212", title: "Direct-Booking Resort Portal", client: "Grandeur Resorts", due: "24 Dec", status: "In Progress", priority: "High", budget: 3.5, team: ["AS", "VP"], category: "Website Development", tasks: mk(["UX Flows", "Booking Engine", "QA", "Launch"], 2), startDate: "05 Nov" },
  { id: "PRJ-213", title: "Microsoft 365 80-Seat Migration", client: "Bharat Freight Corp", due: "15 Nov", status: "Completed", priority: "High", budget: 1.9, team: ["IR", "AS"], category: "Hosting & Cloud", tasks: mk(["DNS Prep", "Mailbox Sync", "Teams Setup", "Handover"], 4), startDate: "10 Oct" },
  { id: "PRJ-214", title: "Cloud VPS & WAF Hardening", client: "Bharat Freight Corp", due: "26 Dec", status: "In Progress", priority: "Medium", budget: 0.9, team: ["IR"], category: "Hosting & Cloud", tasks: mk(["Provision", "Cloudflare WAF", "Backups"], 2), startDate: "18 Nov" },
  { id: "PRJ-215", title: "Bootcamp Admissions Reels & Ads", client: "BrightSpark EdTech", due: "21 Dec", status: "In Progress", priority: "Medium", budget: 1.2, team: ["VP", "SQ"], category: "Paid Ads", tasks: mk(["Video Scripts", "Reels Edit", "Meta Launch"], 2), startDate: "12 Nov" },
  { id: "PRJ-216", title: "Shopify Plus Store Launch", client: "Aura Skincare", due: "10 Nov", status: "Completed", priority: "High", budget: 2.2, team: ["SQ", "VP"], category: "Website Development", tasks: mk(["Theme Setup", "Payments", "QA", "Go Live"], 4), startDate: "01 Oct" },
  { id: "PRJ-217", title: "D2C Meta Acquisition Funnel", client: "Aura Skincare", due: "29 Dec", status: "In Progress", priority: "High", budget: 1.8, team: ["SQ"], category: "Paid Ads", tasks: mk(["Pixel CAPI", "Ad Creatives", "Scaling"], 2), startDate: "15 Nov" },
];

export function rowToProject(r: Record<string, unknown>): ProjectRecord {
  return {
    id: String(r.id),
    title: String(r.title ?? ""),
    client: String(r.client ?? ""),
    due: String(r.due ?? ""),
    status: (String(r.status ?? "Planning") as ProjectStatus) || "Planning",
    priority: (String(r.priority ?? "Medium") as ProjectPriority) || "Medium",
    budget: Number(r.budget) || 0,
    team: Array.isArray(r.team) ? (r.team as string[]) : [],
    category: String(r.category ?? "Website Development"),
    tasks: Array.isArray(r.tasks) ? (r.tasks as ProjectTask[]) : [],
    startDate: String(r.start_date ?? ""),
  };
}

export function projectToRow(p: Partial<ProjectRecord>) {
  const row: Record<string, unknown> = {};
  if (p.id !== undefined) row.id = p.id;
  if (p.title !== undefined) row.title = p.title;
  if (p.client !== undefined) row.client = p.client;
  if (p.due !== undefined) row.due = p.due;
  if (p.status !== undefined) row.status = p.status;
  if (p.priority !== undefined) row.priority = p.priority;
  if (p.budget !== undefined) row.budget = p.budget;
  if (p.team !== undefined) row.team = p.team;
  if (p.category !== undefined) row.category = p.category;
  if (p.tasks !== undefined) row.tasks = p.tasks;
  if (p.startDate !== undefined) row.start_date = p.startDate;
  return row;
}
