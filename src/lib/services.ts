export type SubServiceRecord = {
  id: string;
  service_id: string;
  name: string;
  description: string;
  default_price: number;
  is_active: boolean;
  created_at?: string;
};

export type ServiceRecord = {
  id: string;
  name: string;
  description: string;
  base_price: number;
  billing_cycle: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  sub_services: SubServiceRecord[];
};

export type ServiceSeed = {
  name: string;
  description: string;
  base_price: number;
  billing_cycle: string;
  sub_services: { name: string; description: string; default_price: number }[];
};

export const SEED_SERVICES: ServiceSeed[] = [
  {
    name: "SEO",
    description: "Organic search growth, technical audits, on-page & authority building.",
    base_price: 25000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "Technical SEO Audit", description: "Crawlability, Core Web Vitals, schema & redirects", default_price: 12000 },
      { name: "On-Page Optimization", description: "Meta tags, headings, internal linking & content", default_price: 10000 },
      { name: "Local SEO & GMB", description: "Google Business Profile, citations & local packs", default_price: 8000 },
      { name: "Link Building & Off-Page", description: "High-authority backlinks & PR outreach", default_price: 15000 },
    ],
  },
  {
    name: "Google Ads",
    description: "Search, Performance Max, YouTube & Display paid acquisition.",
    base_price: 20000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "Search Campaigns", description: "High-intent keyword bidding & ad copy testing", default_price: 12000 },
      { name: "Performance Max", description: "Cross-channel automated ROAS optimization", default_price: 15000 },
      { name: "YouTube & Display Ads", description: "Video remarketing & brand awareness funnels", default_price: 10000 },
    ],
  },
  {
    name: "Meta Ads",
    description: "Facebook & Instagram performance marketing and lead generation.",
    base_price: 20000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "Lead Gen Campaigns", description: "Instant forms, WhatsApp & landing page leads", default_price: 12000 },
      { name: "E-Commerce Catalog & ROAS", description: "Dynamic product ads & pixel conversion API", default_price: 18000 },
      { name: "Instagram Brand Awareness", description: "Reels reach & audience building", default_price: 8000 },
    ],
  },
  {
    name: "Website Dev",
    description: "Custom web apps, corporate sites, e-commerce stores & landing pages.",
    base_price: 45000,
    billing_cycle: "One-Time",
    sub_services: [
      { name: "Next.js / React Website", description: "High-speed SSR corporate or SaaS website", default_price: 55000 },
      { name: "WordPress / WooCommerce", description: "CMS business site or WooCommerce store", default_price: 35000 },
      { name: "Shopify Store Setup", description: "Theme customization, payments & shipping setup", default_price: 40000 },
      { name: "Landing Page Funnel", description: "Conversion-focused ad landing page", default_price: 15000 },
    ],
  },
  {
    name: "Branding",
    description: "Visual identity, logo design, brand guidelines & creative kits.",
    base_price: 30000,
    billing_cycle: "One-Time",
    sub_services: [
      { name: "Logo & Brand Identity", description: "Primary logo, marks, palette & typography", default_price: 20000 },
      { name: "Brand Guidelines", description: "Complete brand book for print & digital", default_price: 15000 },
      { name: "Social Media Creatives", description: "Monthly static & carousel post templates", default_price: 12000 },
    ],
  },
  {
    name: "Social Media",
    description: "Organic social calendar, reels production & community management.",
    base_price: 18000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "Instagram & Facebook Mgmt", description: "12-16 posts/month, captions & scheduling", default_price: 14000 },
      { name: "LinkedIn Personal Branding", description: "Founder thought-leadership & B2B growth", default_price: 16000 },
      { name: "Reels & Short Video", description: "Editing, motion graphics & hooks", default_price: 15000 },
    ],
  },
  {
    name: "Hosting & M365",
    description: "Managed cloud hosting, domains, SSL & Microsoft 365 workspace.",
    base_price: 6000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "Cloud VPS Hosting", description: "Managed server, daily backups & uptime monitor", default_price: 4500 },
      { name: "Microsoft 365 Setup", description: "Business email, Teams & SharePoint migration", default_price: 5000 },
      { name: "Domain & SSL Management", description: "DNS, Cloudflare WAF & SSL auto-renewal", default_price: 2000 },
    ],
  },
  {
    name: "Content & Email",
    description: "SEO blogs, email drip automation & WhatsApp lifecycle marketing.",
    base_price: 15000,
    billing_cycle: "Monthly",
    sub_services: [
      { name: "SEO Blog Writing", description: "Long-form researched articles & keyword briefs", default_price: 10000 },
      { name: "Email Drip Automation", description: "Klaviyo / Mailchimp welcome & retention flows", default_price: 12000 },
      { name: "WhatsApp Broadcasts", description: "API template setup & campaign automation", default_price: 8000 },
    ],
  },
];
