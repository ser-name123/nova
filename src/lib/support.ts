export type TicketStatus = "Open" | "In Progress" | "Waiting" | "Resolved";
export type TicketPriority = "Urgent" | "High" | "Normal" | "Low";
export type TicketChannel = "Portal" | "Email" | "WhatsApp" | "Call";
export type TicketCategory =
  | "Technical / Bug"
  | "Billing & GST"
  | "Access & Onboarding"
  | "SEO & Marketing"
  | "Hosting & DNS"
  | "General";

export type TicketReply = {
  from: "client" | "agent" | "note";
  author?: string;
  text: string;
  time: string;
};

export type TicketRecord = {
  id: string;
  subject: string;
  client: string;
  category: TicketCategory;
  channel: TicketChannel;
  priority: TicketPriority;
  status: TicketStatus;
  assignee: string;
  sla: string;
  csat: number | null;
  createdAt: string;
  thread: TicketReply[];
};

export const SEED_TICKETS: TicketRecord[] = [
  {
    id: "TKT-5012",
    subject: "Website contact form not sending emails",
    client: "Apex Infra Pvt Ltd",
    category: "Technical / Bug",
    channel: "Portal",
    priority: "Urgent",
    status: "Open",
    assignee: "Vikram Patel",
    sla: "1h 10m left",
    csat: null,
    createdAt: "Today 10:20 AM",
    thread: [
      {
        from: "client",
        author: "Rohan Mehta",
        text: "Our contact form stopped sending leads to info@apexinfra.in since yesterday evening.",
        time: "10:20 AM",
      },
      {
        from: "note",
        author: "Vikram Patel",
        text: "Checking SMTP relay credentials and Resend webhook logs.",
        time: "10:35 AM",
      },
    ],
  },
  {
    id: "TKT-5011",
    subject: "Add 2 users to Google Ads access",
    client: "Verve Healthcare",
    category: "Access & Onboarding",
    channel: "Email",
    priority: "Normal",
    status: "In Progress",
    assignee: "Neha Kapoor",
    sla: "4h left",
    csat: null,
    createdAt: "Today 09:05 AM",
    thread: [
      {
        from: "client",
        author: "Dr. Siddharth Nair",
        text: "Please add two marketing team members (Standard access) to our Google Ads MCC.",
        time: "09:05 AM",
      },
      {
        from: "agent",
        author: "Neha Kapoor",
        text: "Sure, sending invites to both emails now.",
        time: "09:20 AM",
      },
    ],
  },
  {
    id: "TKT-5010",
    subject: "Monthly SEO report clarification",
    client: "Kroma Apparel",
    category: "SEO & Marketing",
    channel: "WhatsApp",
    priority: "Low",
    status: "Waiting",
    assignee: "Aarav Sharma",
    sla: "On hold",
    csat: null,
    createdAt: "Yesterday",
    thread: [
      {
        from: "client",
        author: "Ananya Verma",
        text: "Can you explain the keyword movement on page 2 for winter jackets?",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "TKT-5009",
    subject: "Invoice GST number correction",
    client: "FinEdge Advisory",
    category: "Billing & GST",
    channel: "Email",
    priority: "High",
    status: "Resolved",
    assignee: "Ishita Rao",
    sla: "Met",
    csat: 5,
    createdAt: "2d ago",
    thread: [
      {
        from: "client",
        author: "Karan Malhotra",
        text: "GSTIN on last invoice needs to be updated to our Mumbai branch.",
        time: "2d ago",
      },
      {
        from: "agent",
        author: "Ishita Rao",
        text: "Corrected invoice re-issued and emailed. Apologies for the inconvenience!",
        time: "2d ago",
      },
    ],
  },
];
