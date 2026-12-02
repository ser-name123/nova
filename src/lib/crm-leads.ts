export type LeadAttachment = { name: string; size: string; category: string };

export type LeadRecord = {
  id: string;
  name: string;
  company: string;
  service: string;
  source: string;
  priority: string;
  stage: string;
  value: string;
  valueNum: number;
  email: string;
  phone: string;
  jobTitle?: string;
  website?: string;
  owner?: string;
  followUp?: string;
  tags?: string[];
  notes?: string;
  score?: number;
  timeline?: string;
  country?: string;
  city?: string;
  industry?: string;
  companySize?: string;
  servicesMulti?: string[];
  billingModel?: string;
  currency?: string;
  utmCampaign?: string;
  lostReason?: string;
  budgetConfirmed?: boolean;
  decisionMaker?: boolean;
  preferredChannel?: string;
  autoWelcomeMsg?: boolean;
  autoFollowUp2d?: boolean;
  attachments?: LeadAttachment[];
};

export function rowToLead(r: Record<string, unknown>): LeadRecord {
  return {
    id: String(r.id),
    name: String(r.name ?? ""),
    company: String(r.company ?? ""),
    service: String(r.service ?? ""),
    source: String(r.source ?? "Manual Entry"),
    priority: String(r.priority ?? "Hot"),
    stage: String(r.stage ?? "New"),
    value: String(r.value ?? "₹0"),
    valueNum: Number(r.value_num) || 0,
    email: String(r.email ?? ""),
    phone: String(r.phone ?? ""),
    jobTitle: String(r.job_title ?? ""),
    website: String(r.website ?? ""),
    owner: String(r.owner ?? "Aarav Sharma"),
    followUp: String(r.follow_up ?? ""),
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    notes: String(r.notes ?? ""),
    score: Number(r.score) || 75,
    timeline: String(r.timeline ?? ""),
    country: String(r.country ?? "India"),
    city: String(r.city ?? ""),
    industry: String(r.industry ?? ""),
    companySize: String(r.company_size ?? ""),
    servicesMulti: Array.isArray(r.services_multi) ? (r.services_multi as string[]) : [],
    billingModel: String(r.billing_model ?? ""),
    currency: String(r.currency ?? "INR"),
    utmCampaign: String(r.utm_campaign ?? ""),
    lostReason: r.lost_reason ? String(r.lost_reason) : undefined,
    budgetConfirmed: r.budget_confirmed !== false,
    decisionMaker: r.decision_maker !== false,
    preferredChannel: String(r.preferred_channel ?? "WhatsApp"),
    autoWelcomeMsg: r.auto_welcome_msg !== false,
    autoFollowUp2d: r.auto_follow_up_2d !== false,
    attachments: Array.isArray(r.attachments) ? (r.attachments as LeadAttachment[]) : [],
  };
}

export function leadToRow(l: Partial<LeadRecord>) {
  const row: Record<string, unknown> = {};
  if (l.id !== undefined) row.id = l.id;
  if (l.name !== undefined) row.name = l.name;
  if (l.company !== undefined) row.company = l.company;
  if (l.service !== undefined) row.service = l.service;
  if (l.source !== undefined) row.source = l.source;
  if (l.priority !== undefined) row.priority = l.priority;
  if (l.stage !== undefined) row.stage = l.stage;
  if (l.value !== undefined) row.value = l.value;
  if (l.valueNum !== undefined) row.value_num = l.valueNum;
  if (l.email !== undefined) row.email = l.email;
  if (l.phone !== undefined) row.phone = l.phone;
  if (l.jobTitle !== undefined) row.job_title = l.jobTitle;
  if (l.website !== undefined) row.website = l.website;
  if (l.owner !== undefined) row.owner = l.owner;
  if (l.followUp !== undefined) row.follow_up = l.followUp;
  if (l.tags !== undefined) row.tags = l.tags;
  if (l.notes !== undefined) row.notes = l.notes;
  if (l.score !== undefined) row.score = l.score;
  if (l.timeline !== undefined) row.timeline = l.timeline;
  if (l.country !== undefined) row.country = l.country;
  if (l.city !== undefined) row.city = l.city;
  if (l.industry !== undefined) row.industry = l.industry;
  if (l.companySize !== undefined) row.company_size = l.companySize;
  if (l.servicesMulti !== undefined) row.services_multi = l.servicesMulti;
  if (l.billingModel !== undefined) row.billing_model = l.billingModel;
  if (l.currency !== undefined) row.currency = l.currency;
  if (l.utmCampaign !== undefined) row.utm_campaign = l.utmCampaign;
  if (l.lostReason !== undefined) row.lost_reason = l.lostReason ?? null;
  if (l.budgetConfirmed !== undefined) row.budget_confirmed = l.budgetConfirmed;
  if (l.decisionMaker !== undefined) row.decision_maker = l.decisionMaker;
  if (l.preferredChannel !== undefined) row.preferred_channel = l.preferredChannel;
  if (l.autoWelcomeMsg !== undefined) row.auto_welcome_msg = l.autoWelcomeMsg;
  if (l.autoFollowUp2d !== undefined) row.auto_follow_up_2d = l.autoFollowUp2d;
  if (l.attachments !== undefined) row.attachments = l.attachments;
  return row;
}
