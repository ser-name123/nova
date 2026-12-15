export type FollowUpEntityType =
  | "Lead"
  | "Client"
  | "Quotation"
  | "Project"
  | "Internal";

export type FollowUpChannel =
  | "WhatsApp"
  | "Call"
  | "Email"
  | "Meeting"
  | "Task";

export type FollowUpPriority = "High" | "Medium" | "Low";

export type FollowUpStatus =
  | "Pending"
  | "In Progress"
  | "Waiting Client"
  | "Completed"
  | "Snoozed";

export type FollowUpTouchpoint = {
  at: string;
  channel: FollowUpChannel;
  note: string;
};

export type FollowUpRecord = {
  id: string;
  title: string;
  entityType: FollowUpEntityType;
  entityName: string;
  contactName?: string;
  phone?: string;
  email?: string;
  channel: FollowUpChannel;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string;
  owner: string;
  estValue: number; // in Lakhs (₹ L)
  notes?: string;
  autoRule?: string;
  touchpoints: FollowUpTouchpoint[];
  createdAt: string;
};

function offsetIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const SEED_FOLLOW_UPS: FollowUpRecord[] = [
  {
    id: "FU-301",
    title: "Follow up on Corporate Website Quotation #QT-218",
    entityType: "Quotation",
    entityName: "Apex Infra Pvt Ltd",
    contactName: "Rohan Mehta",
    phone: "+91 98100 11223",
    email: "rohan@apexinfra.in",
    channel: "WhatsApp",
    priority: "High",
    status: "Pending",
    dueDate: offsetIso(-1),
    dueTime: "11:00",
    owner: "Aarav Sharma",
    estValue: 2.4,
    notes: "Client asked for 2-phase milestone split; share revised PDF on WhatsApp.",
    autoRule: "2-Day Auto Follow-up",
    touchpoints: [
      { at: "Yesterday 16:30", channel: "Email", note: "Sent quotation PDF and scope deck." },
    ],
    createdAt: offsetIso(-3),
  },
  {
    id: "FU-302",
    title: "Q4 Meta & Catalog ROAS Weekly Review Call",
    entityType: "Client",
    entityName: "Kroma Apparel",
    contactName: "Ananya Verma",
    phone: "+91 98201 44556",
    email: "ananya@kroma.in",
    channel: "Call",
    priority: "High",
    status: "In Progress",
    dueDate: offsetIso(0),
    dueTime: "15:30",
    owner: "Sana Qureshi",
    estValue: 3.1,
    notes: "Review top 3 winning creatives and scale daily budget by 20%.",
    autoRule: "Weekly Retainer Sync",
    touchpoints: [
      { at: "Today 10:15", channel: "WhatsApp", note: "Confirmed 3:30 PM Zoom/Call slot." },
    ],
    createdAt: offsetIso(-2),
  },
  {
    id: "FU-303",
    title: "GMB Verification & Local Citations Sign-off",
    entityType: "Project",
    entityName: "Verve Healthcare",
    contactName: "Dr. Siddharth Nair",
    phone: "+91 97654 22110",
    email: "siddharth@vervedental.in",
    channel: "Email",
    priority: "Medium",
    status: "Waiting Client",
    dueDate: offsetIso(0),
    dueTime: "17:00",
    owner: "Neha Kapoor",
    estValue: 1.8,
    notes: "Waiting for OTP/postcard verification confirmation from Pune clinic.",
    autoRule: "Pending Client Input",
    touchpoints: [],
    createdAt: offsetIso(-4),
  },
  {
    id: "FU-304",
    title: "B2B LinkedIn Lead Funnel — Discovery Deck Walkthrough",
    entityType: "Lead",
    entityName: "FinEdge Advisory",
    contactName: "Karan Malhotra",
    phone: "+91 99100 77889",
    email: "karan@finedge.co.in",
    channel: "Meeting",
    priority: "High",
    status: "Pending",
    dueDate: offsetIso(1),
    dueTime: "12:00",
    owner: "Vikram Patel",
    estValue: 1.5,
    notes: "Prepare CPL benchmarks for wealth management campaigns.",
    autoRule: "Manual",
    touchpoints: [],
    createdAt: offsetIso(-1),
  },
  {
    id: "FU-305",
    title: "SSL & Cloudflare WAF Renewal Confirmation",
    entityType: "Client",
    entityName: "Bharat Freight Corp",
    contactName: "Rajesh Sharma",
    phone: "+91 98450 33221",
    email: "it@bharatfreight.com",
    channel: "Task",
    priority: "Medium",
    status: "Pending",
    dueDate: offsetIso(3),
    dueTime: "14:00",
    owner: "Ishita Rao",
    estValue: 0.9,
    notes: "Verify DNS proxy rules and backup schedule before renewal.",
    autoRule: "Renewal Reminder",
    touchpoints: [],
    createdAt: offsetIso(-5),
  },
  {
    id: "FU-306",
    title: "Shopify Plus Launch Handover & Training",
    entityType: "Project",
    entityName: "Aura Skincare",
    contactName: "Meera Joshi",
    phone: "+91 98990 55443",
    email: "meera@auraskincare.in",
    channel: "Meeting",
    priority: "Low",
    status: "Completed",
    dueDate: offsetIso(-2),
    dueTime: "16:00",
    owner: "Sana Qureshi",
    estValue: 2.2,
    notes: "Completed store walkthrough and shared Loom recording.",
    autoRule: "Manual",
    touchpoints: [
      { at: "2d ago 16:45", channel: "Meeting", note: "Training completed, client signed off." },
    ],
    createdAt: offsetIso(-7),
  },
];
