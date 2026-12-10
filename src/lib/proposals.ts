export type ProposalStatus = "Draft" | "Sent" | "Under Review" | "Approved" | "Rejected";

/** Country-wise tax structure. The deal value is always pre-tax (net); tax is
 *  added on top per the region. taxPct is stored; currency is stored so the
 *  right symbol + tax label (GST/VAT/Sales Tax) show on saved proposals. */
export type TaxRegion = {
  key: string;
  country: string;
  currency: "INR" | "USD" | "AED" | "GBP" | "CAD";
  symbol: string;
  taxLabel: string;
  taxPct: number;
};

export const TAX_REGIONS: TaxRegion[] = [
  { key: "India", country: "India", currency: "INR", symbol: "₹", taxLabel: "GST", taxPct: 18 },
  { key: "UAE", country: "UAE", currency: "AED", symbol: "AED ", taxLabel: "VAT", taxPct: 5 },
  { key: "UK", country: "UK", currency: "GBP", symbol: "£", taxLabel: "VAT", taxPct: 20 },
  { key: "USA", country: "USA", currency: "USD", symbol: "$", taxLabel: "Sales Tax", taxPct: 0 },
  { key: "Canada", country: "Canada", currency: "CAD", symbol: "C$", taxLabel: "GST/HST", taxPct: 5 },
];

export function currencySymbol(currency: string): string {
  return TAX_REGIONS.find((r) => r.currency === currency)?.symbol ?? "₹";
}

/** Tax label for a currency — GST (INR), VAT (AED/GBP), Sales Tax (USD), GST/HST (CAD). */
export function taxLabelForCurrency(currency: string): string {
  switch (currency) {
    case "INR":
      return "GST";
    case "AED":
    case "GBP":
      return "VAT";
    case "USD":
      return "Sales Tax";
    case "CAD":
      return "GST/HST";
    default:
      return "Tax";
  }
}

/** True when a Supabase error means proposals.currency doesn't exist yet. */
export function isMissingCurrencyColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    Boolean(error.message && error.message.toLowerCase().includes("currency"))
  );
}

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
  currency?: string;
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
    currency: r.currency ? String(r.currency) : "INR",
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
  if (p.currency !== undefined) row.currency = p.currency;
  return row;
}
