export type ProposalStatus = "Draft" | "Sent" | "Under Review" | "Approved" | "Rejected";

export type ProposalLineItem = {
  desc: string;
  qty: number;
  rate: number;
};

export type ProposalRecord = {
  id: string;
  client: string;
  leadId?: string;
  title: string;
  version: string;
  valueNum: number;
  opens: number;
  status: ProposalStatus;
  template: string;
  items: ProposalLineItem[];
  taxPct: number;
  discountPct: number;
  validity: number;
  preparedBy: string;
  executiveSummary: string;
  deliverables: string[];
  timelineWeeks: number;
  terms: string;
  createdAt?: string;
};

export function rowToProposal(r: Record<string, unknown>): ProposalRecord {
  return {
    id: String(r.id),
    client: String(r.client ?? ""),
    leadId: String(r.lead_id ?? ""),
    title: String(r.title ?? ""),
    version: String(r.version ?? "v1.0"),
    valueNum: Number(r.value_num) || 0,
    opens: Number(r.opens) || 0,
    status: (String(r.status ?? "Draft") as ProposalStatus) || "Draft",
    template: String(r.template ?? "Custom"),
    items: Array.isArray(r.items) ? (r.items as ProposalLineItem[]) : [],
    taxPct: r.tax_pct !== undefined ? Number(r.tax_pct) : 18,
    discountPct: r.discount_pct !== undefined ? Number(r.discount_pct) : 0,
    validity: r.validity !== undefined ? Number(r.validity) : 30,
    preparedBy: String(r.prepared_by ?? "Super Admin"),
    executiveSummary: String(r.executive_summary ?? ""),
    deliverables: Array.isArray(r.deliverables) ? (r.deliverables as string[]) : [],
    timelineWeeks: r.timeline_weeks !== undefined ? Number(r.timeline_weeks) : 4,
    terms: String(r.terms ?? ""),
    createdAt: r.created_at ? String(r.created_at) : undefined,
  };
}

export function proposalToRow(p: Partial<ProposalRecord>) {
  const row: Record<string, unknown> = {};
  if (p.id !== undefined) row.id = p.id;
  if (p.client !== undefined) row.client = p.client;
  if (p.leadId !== undefined) row.lead_id = p.leadId;
  if (p.title !== undefined) row.title = p.title;
  if (p.version !== undefined) row.version = p.version;
  if (p.valueNum !== undefined) row.value_num = p.valueNum;
  if (p.opens !== undefined) row.opens = p.opens;
  if (p.status !== undefined) row.status = p.status;
  if (p.template !== undefined) row.template = p.template;
  if (p.items !== undefined) row.items = p.items;
  if (p.taxPct !== undefined) row.tax_pct = p.taxPct;
  if (p.discountPct !== undefined) row.discount_pct = p.discountPct;
  if (p.validity !== undefined) row.validity = p.validity;
  if (p.preparedBy !== undefined) row.prepared_by = p.preparedBy;
  if (p.executiveSummary !== undefined) row.executive_summary = p.executiveSummary;
  if (p.deliverables !== undefined) row.deliverables = p.deliverables;
  if (p.timelineWeeks !== undefined) row.timeline_weeks = p.timelineWeeks;
  if (p.terms !== undefined) row.terms = p.terms;
  return row;
}
