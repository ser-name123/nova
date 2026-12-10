export type QuoteStatus = "Draft" | "Sent" | "Pending" | "Accepted" | "Rejected";
export type QuoteLineItem = { desc: string; qty: number; rate: number; recurring: boolean; cycle?: string };
export type QuoteMilestone = { name: string; pct: number };

/** Built-in billing cycles; the UI can add custom ones on top of these. */
export const QUOTE_CYCLES = ["One-Time", "Monthly", "Quarterly", "Half-Yearly", "Yearly"];

/** The cycle of a line item, falling back from the legacy `recurring` flag. */
export function cycleOf(it: { recurring?: boolean; cycle?: string }): string {
  if (it.cycle && it.cycle.trim()) return it.cycle;
  return it.recurring ? "Monthly" : "One-Time";
}

export type QuoteRecord = {
  id: string;
  client: string;
  proposalId?: string;
  type: string;
  currency: string;
  symbol: string;
  fx: number;
  items: QuoteLineItem[];
  milestones: QuoteMilestone[];
  taxPct: number;
  discountPct: number;
  validUntil: string;
  createdAt?: string;
  status: QuoteStatus;
  notes?: string;
};

export function rowToQuote(r: Record<string, unknown>): QuoteRecord {
  return {
    id: String(r.id),
    client: String(r.client ?? ""),
    proposalId: String(r.proposal_id ?? ""),
    type: String(r.type ?? "One-Time Project"),
    currency: String(r.currency ?? "INR"),
    symbol: String(r.symbol ?? "₹"),
    fx: Number(r.fx) || 1,
    items: Array.isArray(r.items) ? (r.items as QuoteLineItem[]) : [],
    milestones: Array.isArray(r.milestones) ? (r.milestones as QuoteMilestone[]) : [],
    taxPct: r.tax_pct !== undefined ? Number(r.tax_pct) : 18,
    discountPct: r.discount_pct !== undefined ? Number(r.discount_pct) : 0,
    validUntil: String(r.valid_until ?? ""),
    createdAt: r.created_at ? String(r.created_at) : "",
    status: (String(r.status ?? "Draft") as QuoteStatus) || "Draft",
    notes: String(r.notes ?? ""),
  };
}

export function quoteToRow(q: Partial<QuoteRecord>) {
  const row: Record<string, unknown> = {};
  if (q.id !== undefined) row.id = q.id;
  if (q.client !== undefined) row.client = q.client;
  if (q.proposalId !== undefined) row.proposal_id = q.proposalId;
  if (q.type !== undefined) row.type = q.type;
  if (q.currency !== undefined) row.currency = q.currency;
  if (q.symbol !== undefined) row.symbol = q.symbol;
  if (q.fx !== undefined) row.fx = q.fx;
  if (q.items !== undefined) row.items = q.items;
  if (q.milestones !== undefined) row.milestones = q.milestones;
  if (q.taxPct !== undefined) row.tax_pct = q.taxPct;
  if (q.discountPct !== undefined) row.discount_pct = q.discountPct;
  if (q.validUntil !== undefined) row.valid_until = q.validUntil;
  if (q.status !== undefined) row.status = q.status;
  if (q.notes !== undefined) row.notes = q.notes;
  return row;
}
