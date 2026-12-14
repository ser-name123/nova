"use client";

import React from "react";
import { Globe, MapPin, Phone } from "lucide-react";
import type { QuoteRecord } from "@/lib/quotations";
import type { CorporateProfileConfig } from "@/lib/quotation-settings";

type Props = {
  quote: QuoteRecord;
  profile: CorporateProfileConfig;
};

const DEFAULT_AMC_TERMS = [
  "AMC coverage is valid for one year from the agreed commencement date.",
  "Support will be provided during agreed business hours.",
  "Email account changes, password resets, and security policy modifications will be performed following authorization from the client.",
  "Website and email support is limited to the services specified in the approved AMC scope.",
  "Major website redesigns, new features, additional pages, third-party integrations, and advanced security projects are excluded and will be quoted separately.",
  "Issues arising from third-party service outages or external providers are subject to their respective support and service terms.",
  "AMC renewal charges will apply after the initial one-year period.",
];

const DEFAULT_PAYMENT_TERMS = [
  "100% advance payment is required for Domain, Hosting, SSL, and third-party subscription renewals, as these services are procured in advance from external providers.",
  "Milestone payments apply for custom development, marketing retainers, and Annual Maintenance Contracts (AMC) as agreed.",
  "All payments must be cleared before the commencement of the respective services.",
  "Any additional services or requirements outside the approved scope will be quoted and billed separately.",
];

const DEFAULT_TERMS_SECTIONS = [
  {
    title: "1. General",
    bullets: [
      "Services will commence upon receipt of the agreed payment.",
      "The client must provide the necessary account credentials, access permissions, and authorization required to perform the services.",
      "Any delays in receiving account access, approvals, or required information may affect the service completion timeline.",
      "Any additional services, configurations, or changes beyond the approved scope will be quoted and billed separately.",
      "All third-party services are subject to the respective service provider's terms, conditions, policies, and availability.",
    ],
  },
  {
    title: "2. Project Delivery & Hosting / Subscriptions",
    bullets: [
      "All domain, hosting, SSL, and SaaS subscription renewals are valid for the agreed term and subject to registrar/provider policies.",
      "Domain ownership and registration details remain under the client's agreed account.",
      "Additional server resources, upgrades, software licenses, or third-party integrations will be charged separately.",
      "Subscription payments are non-refundable once the renewal or procurement has been processed.",
    ],
  },
  {
    title: "3. Maintenance, Support & Cancellation",
    bullets: [
      "Support coverage is limited to the services specifically mentioned in the approved scope of work.",
      "If a service is cancelled before activation or commencement, a partial refund may be considered after deducting expenses or costs already incurred.",
      "Any approved refunds will be processed in accordance with the applicable service provider's refund policies.",
    ],
  },
];

function NovaLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-12 w-12 text-xl" : size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10 text-base";
  const title = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  const sub = size === "lg" ? "text-[11px]" : "text-[9px]";
  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`${box} grid place-items-center rounded-xl font-black text-white shadow-sm`}
        style={{ background: "linear-gradient(135deg, #0eb57d 0%, #0f67a6 100%)" }}
      >
        N
      </div>
      <div className="leading-tight">
        <div className={`${title} font-extrabold tracking-tight text-[#0f67a6]`}>
          NOVA TECH
        </div>
        <div className={`${sub} font-semibold tracking-[0.18em] text-[#1e3a5f] uppercase`}>
          DIGITAL SOLUTIONS
        </div>
      </div>
    </div>
  );
}

function InnerPageShell({
  children,
  profile,
  hideHeader,
}: {
  children: React.ReactNode;
  profile: CorporateProfileConfig;
  hideHeader?: boolean;
}) {
  return (
    <div className="corp-a4-page relative mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col justify-between overflow-hidden bg-white px-12 pt-8 pb-8 text-slate-800 shadow-lg print:m-0 print:max-w-none print:shadow-none">
      {/* Left Brand Accent Stripe */}
      <div className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 flex flex-col gap-1.5">
        <div className="h-5 w-2.5 -skew-y-12 bg-[#0f67a6]" />
        <div className="h-5 w-2.5 -skew-y-12 bg-[#0eb57d]" />
        <div className="h-52 w-2.5 bg-[#0f67a6]" />
      </div>

      <div>
        {!hideHeader && (
          <div className="mb-6 flex justify-end">
            <NovaLogo size="sm" />
          </div>
        )}
        <div className="pl-2">{children}</div>
      </div>

      {/* Footer */}
      <div className="mt-8 border-t border-slate-200 pt-3 pl-2">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#0f67a6] text-white">
              <Phone className="h-2.5 w-2.5" />
            </span>
            {profile.phone}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#0f67a6] text-white">
              <Globe className="h-2.5 w-2.5" />
            </span>
            <span>
              {profile.website}
              <br />
              {profile.email}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#0f67a6] text-white">
              <MapPin className="h-2.5 w-2.5" />
            </span>
            {profile.address}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-gradient-to-r from-[#0f67a6] via-[#0f67a6] to-[#0eb57d]" />
      </div>
    </div>
  );
}

export function CorporateQuotationDocument({ quote, profile }: Props) {
  const meta = quote.corporateMeta ?? {};
  const subtotal = quote.items.reduce((s, it) => s + it.qty * it.rate, 0);
  const discAmt = Math.round((subtotal * (quote.discountPct || 0)) / 100);
  const afterDisc = Math.max(0, subtotal - discAmt);
  const taxAmt = Math.round((afterDisc * (quote.taxPct || 0)) / 100);
  const grandTotal = afterDisc + taxAmt;

  const refNo = meta.refNo?.trim() || `NT-${quote.id}`;
  const letterDate =
    meta.letterDate?.trim() ||
    new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  const coverTitle = meta.coverTitle?.trim() || "BUSINESS PROPOSAL";
  const coverBadge = meta.coverBadge?.trim() || "DIGITAL";
  const subject =
    meta.subject?.trim() ||
    `Proposal for ${quote.items[0]?.desc || quote.type || "Website & Digital Services"}`;
  const overview =
    meta.projectOverview?.trim() ||
    "We propose providing a comprehensive digital & technology solution engineered to ensure reliable operations, measurable growth, and ongoing technical excellence.";

  const amcTerms = meta.amcTerms?.length ? meta.amcTerms : DEFAULT_AMC_TERMS;
  const paymentTerms = meta.paymentTerms?.length
    ? meta.paymentTerms
    : DEFAULT_PAYMENT_TERMS;
  const termsSections = meta.termsSections?.length
    ? meta.termsSections
    : DEFAULT_TERMS_SECTIONS;

  const fmtAmt = (n: number) =>
    `${quote.currency} ${n.toLocaleString("en-IN")}`;

  return (
    <div className="space-y-6 bg-slate-200/70 p-4 print:space-y-0 print:bg-white print:p-0">
      {/* PAGE 1: COVER PAGE */}
      <div className="corp-a4-page relative mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col justify-between overflow-hidden bg-white shadow-lg print:m-0 print:max-w-none print:shadow-none">
        <div
          className="relative flex flex-1 flex-col justify-center px-14 pt-20 pb-28"
          style={{
            background:
              "linear-gradient(180deg, #b8e8ff 0%, #c9eeff 60%, #99d9ff 100%)",
          }}
        >
          <div className="max-w-xl">
            <div className="text-4xl font-light tracking-wide text-slate-800">
              {coverTitle.split(" ")[0] || "BUSINESS"}
            </div>
            <div className="mt-1 text-6xl font-black tracking-tight text-slate-800">
              {coverTitle.split(" ").slice(1).join(" ") || "PROPOSAL"}
            </div>
            <div className="mt-3 inline-block bg-[#1565c0] px-5 py-1.5 text-lg font-bold tracking-[0.28em] text-white uppercase shadow-sm">
              {coverBadge}
            </div>
            <div className="mt-6 text-sm font-medium text-slate-700">
              Prepared for <span className="font-bold text-slate-900">{quote.client}</span> · Ref: {refNo}
            </div>
          </div>

          {/* Curved Wave SVG */}
          <svg
            viewBox="0 0 1440 280"
            preserveAspectRatio="none"
            className="pointer-events-none absolute right-0 bottom-0 left-0 h-44 w-full"
          >
            <path
              d="M0,120 C320,20 580,220 960,160 C1200,120 1350,40 1440,20 L1440,280 L0,280 Z"
              fill="#1e88e5"
              fillOpacity="0.45"
            />
            <path
              d="M0,160 C340,60 660,250 1040,180 C1240,145 1370,85 1440,65 L1440,280 L0,280 Z"
              fill="#0f67a6"
              fillOpacity="0.75"
            />
            <path
              d="M0,195 C380,105 700,275 1100,200 C1280,165 1385,125 1440,110 L1440,280 L0,280 Z"
              fill="#ffffff"
            />
          </svg>
        </div>

        <div className="flex flex-col items-center justify-center bg-white px-10 pt-2 pb-10 text-center">
          <NovaLogo size="lg" />
          <div className="mt-4 rounded-lg border border-[#0f67a6]/40 px-5 py-1.5 text-xs font-medium text-[#0f67a6]">
            {profile.website} | {profile.tagline}
          </div>
        </div>
      </div>

      {/* PAGE 2: FORMAL COVER LETTER */}
      <div className="corp-a4-page relative mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col justify-between overflow-hidden bg-white px-14 pt-12 pb-32 text-slate-800 shadow-lg print:m-0 print:max-w-none print:shadow-none">
        <div>
          <div className="flex items-start justify-between text-xs font-medium text-slate-700">
            <div>
              <div>Ref No: {refNo}</div>
              <div className="mt-0.5">{letterDate}</div>
            </div>
            <div>{letterDate.split(",")[0]}</div>
          </div>

          <div className="mt-6 text-xs leading-relaxed text-slate-800">
            <div className="text-sm font-bold text-slate-900">{quote.client}</div>
            {meta.attentionTo && (
              <div className="font-bold">Kind Attn: {meta.attentionTo}</div>
            )}
            {meta.attentionRole && <div>{meta.attentionRole}</div>}
            {meta.clientPhone && <div>M: {meta.clientPhone}</div>}
            {meta.clientEmail && (
              <div>
                E: <span className="text-[#0f67a6] underline">{meta.clientEmail}</span>
              </div>
            )}
            {meta.clientWebsite && (
              <div>
                W: <span className="text-[#0f67a6] underline">{meta.clientWebsite}</span>
              </div>
            )}
          </div>

          <div className="mt-6 text-sm font-bold text-slate-900">
            Sub: {subject}
          </div>

          <div className="mt-4 space-y-3 text-xs leading-6 text-slate-700">
            <p>Dear Sir,</p>
            <p>
              At the outset, we would like to thank you for allowing us to propose our
              services and solutions to meet your requirements. Based on previous
              discussions, we are pleased to submit our proposal for your kind
              consideration.
            </p>
            <p>
              We request you to go through our proposal in detail and let us have your
              feedback. We assure you the best of our services.
            </p>
            <p>
              If you need any clarification regarding our proposal, you can get in touch
              with the undersigned.
            </p>
            <p>Thank you,</p>
          </div>

          <div className="mt-8 space-y-3">
            <NovaLogo size="md" />
            <div className="text-xs leading-relaxed text-slate-700">
              <div className="text-sm font-bold text-slate-900">
                {profile.signatoryName}
              </div>
              <div>{profile.signatoryTitle}</div>
              <div>M: {profile.signatoryPhone}</div>
              <div>
                E:{" "}
                <span className="text-[#0f67a6] underline">
                  {profile.signatoryEmail}
                </span>
              </div>
              <div>
                W:{" "}
                <span className="text-[#0f67a6] underline">{profile.website}</span>
              </div>
            </div>
          </div>
        </div>

        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="pointer-events-none absolute right-0 bottom-0 left-0 h-32 w-full"
        >
          <path
            d="M0,120 C360,220 820,40 1440,120 L1440,240 L0,240 Z"
            fill="#0f67a6"
            fillOpacity="0.85"
          />
          <path
            d="M0,160 C420,235 900,80 1440,155 L1440,240 L0,240 Z"
            fill="#64b5f6"
            fillOpacity="0.55"
          />
        </svg>
      </div>

      {/* PAGE 3: ABOUT NOVA TECH & WHY CHOOSE US */}
      <InnerPageShell profile={profile}>
        <div className="space-y-6">
          <div>
            <div className="h-1 w-14 rounded-full bg-gradient-to-r from-[#0f67a6] to-[#0eb57d]" />
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              About{" "}
              <span className="bg-gradient-to-r from-[#0f67a6] to-[#0eb57d] bg-clip-text text-transparent">
                Nova Tech
              </span>
            </h2>
            <p className="text-xs font-semibold tracking-[0.2em] text-slate-500 uppercase">
              Digital Solutions
            </p>
            <p className="mt-3 text-xs leading-5 text-slate-600">
              Nova Tech Digital Solutions is a technology-driven company providing
              innovative and reliable digital solutions to businesses of all sizes. We
              help organizations improve efficiency, strengthen security, and achieve
              sustainable growth through modern technology, automation, and strategic
              digital solutions.
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Our team of experts is committed to delivering high-quality services,
              tailored to each client&apos;s unique needs, with a focus on long-term
              partnership, innovation, and measurable results.
            </p>
          </div>

          <div className="grid grid-cols-4 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
            {[
              { title: "End-to-End IT Solutions", color: "#0f67a6" },
              { title: "Cloud & Infrastructure", color: "#0eb57d" },
              { title: "Security & Compliance", color: "#0f67a6" },
              { title: "Digital Transformation", color: "#0eb57d" },
            ].map((p) => (
              <div key={p.title} className="space-y-1.5">
                <div
                  className="mx-auto grid h-9 w-9 place-items-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: p.color }}
                >
                  ✓
                </div>
                <div className="text-[11px] font-bold text-slate-800">{p.title}</div>
              </div>
            ))}
          </div>

          <div>
            <div className="h-1 w-14 rounded-full bg-gradient-to-r from-[#0f67a6] to-[#0eb57d]" />
            <h3 className="mt-2 text-2xl font-black text-slate-900">
              Why <span className="text-[#0f67a6]">Choose</span>{" "}
              <span className="text-[#0eb57d]">Us</span>
            </h3>
            <div className="mt-4 grid grid-cols-4 gap-3">
              {[
                {
                  title: "Innovative Solutions",
                  desc: "We use the latest technologies to deliver smarter and more efficient solutions.",
                },
                {
                  title: "Client-Focused Approach",
                  desc: "We understand your business needs and deliver tailored solutions for real results.",
                },
                {
                  title: "Reliable Partnership",
                  desc: "We believe in long-term relationships built on trust, transparency, and consistent support.",
                },
                {
                  title: "Measurable Growth",
                  desc: "Our solutions are designed to improve efficiency, boost performance, and drive business growth.",
                },
              ].map((c) => (
                <div
                  key={c.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center"
                >
                  <div className="mx-auto grid h-8 w-8 place-items-center rounded-full bg-[#0f67a6]/10 text-xs font-bold text-[#0f67a6]">
                    ★
                  </div>
                  <div className="mt-2 text-xs font-bold text-slate-900">{c.title}</div>
                  <div className="mt-1.5 text-[10px] leading-4 text-slate-600">{c.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE 4: VALUES, MISSION & VISION */}
      <InnerPageShell profile={profile}>
        <div className="space-y-5">
          <div>
            <div className="h-1 w-14 rounded-full bg-gradient-to-r from-[#0f67a6] to-[#0eb57d]" />
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              Our Values,{" "}
              <span className="bg-gradient-to-r from-[#0f67a6] to-[#0eb57d] bg-clip-text text-transparent">
                Mission &amp; Vision
              </span>
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Guided by Purpose. Driven by Innovation.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-sky-50/60 p-4">
              <div className="text-sm font-extrabold text-[#0f67a6]">Our Mission</div>
              <p className="mt-1.5 text-[11px] leading-4 text-slate-600">
                To empower businesses with innovative and reliable technology solutions
                that improve efficiency, drive growth, and create long-term value
                through digital transformation.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-emerald-50/60 p-4">
              <div className="text-sm font-extrabold text-[#0eb57d]">Our Vision</div>
              <p className="mt-1.5 text-[11px] leading-4 text-slate-600">
                To be a trusted technology partner, recognized for delivering
                innovative, scalable, and impactful digital solutions that help
                businesses thrive in a connected world.
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900">
              Our <span className="text-[#0eb57d]">Core Values</span>
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {[
                { t: "Innovation", d: "We embrace new ideas and technologies to deliver smarter solutions." },
                { t: "Client Focus", d: "We put our clients first, understanding their goals to create real value." },
                { t: "Integrity", d: "We believe in honest communication, transparency, and doing the right thing." },
                { t: "Excellence", d: "We are committed to high standards, quality work, and continuous improvement." },
                { t: "Collaboration", d: "We work together with clients and partners to achieve shared success." },
                { t: "Growth", d: "We focus on creating long-term opportunities for our clients and team." },
              ].map((v) => (
                <div key={v.t} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-xs font-bold text-slate-900">{v.t}</div>
                  <div className="mt-1 h-0.5 w-6 bg-[#0eb57d]" />
                  <p className="mt-1.5 text-[10px] leading-4 text-slate-600">{v.d}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0d3b66] p-5 text-white">
            <div className="text-base font-extrabold">Our Commitment</div>
            <p className="mt-1 text-[11px] leading-4 text-sky-100">
              We are committed to building long-term partnerships, delivering reliable
              solutions, and helping businesses navigate the digital future with
              confidence.
            </p>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE 5: WHAT WE DO */}
      <InnerPageShell profile={profile}>
        <div className="space-y-5">
          <div>
            <div className="h-1 w-14 rounded-full bg-gradient-to-r from-[#0f67a6] to-[#0eb57d]" />
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              What <span className="text-[#0f67a6]">We</span>{" "}
              <span className="text-[#0eb57d]">Do</span>
            </h2>
            <p className="text-xs text-slate-500">
              Turning Ideas into Real Business Results
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              {
                t: "Automate your business",
                d: "Streamline tasks and reduce manual work with smart automation solutions.",
              },
              {
                t: "Build digital platforms",
                d: "Create strong online presence and systems that drive your business forward.",
              },
              {
                t: "Generate leads",
                d: "Attract and convert potential customers through data-driven marketing strategies.",
              },
              {
                t: "Scale growth",
                d: "Enable long-term business expansion with technology, strategy, and continuous support.",
              },
            ].map((w) => (
              <div key={w.t} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-extrabold text-[#0f67a6]">{w.t}</div>
                <div className="mt-1 h-0.5 w-8 bg-[#0eb57d]" />
                <p className="mt-2 text-[11px] leading-4 text-slate-600">{w.d}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#0f67a6] to-[#0eb57d] p-5 text-white">
            <div className="text-lg font-extrabold">How We Help Businesses Grow</div>
            <p className="mt-1.5 text-xs leading-5 text-white/90">
              We help businesses grow by delivering end-to-end digital solutions
              tailored to their needs — including website design &amp; development,
              SEO, paid advertising, social media marketing, lead generation,
              conversion optimization, and AI automation to maximize ROI.
            </p>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE 6: OUR SERVICES */}
      <InnerPageShell profile={profile}>
        <div className="space-y-4">
          <div>
            <h2 className="text-3xl font-black text-slate-900">
              Our <span className="text-[#0f67a6]">Services</span>
            </h2>
            <p className="text-xs text-slate-500">
              Smart Technology Solutions for Modern Businesses
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              {
                n: "01",
                t: "Managed IT Services",
                items: ["Managed IT Support", "Desktop & End-User Support", "IT Helpdesk", "Server Management", "Infrastructure Monitoring"],
              },
              {
                n: "02",
                t: "Network & Cybersecurity",
                items: ["Network Design & Setup", "Firewall Management", "Endpoint Security", "Security Monitoring", "Vulnerability Assessment"],
              },
              {
                n: "03",
                t: "Cloud & Microsoft 365",
                items: ["Cloud Solutions", "Cloud Migration", "Microsoft 365 / Office 365", "Cloud Backup", "Cloud Monitoring & Support"],
              },
              {
                n: "04",
                t: "Backup & Disaster Recovery",
                items: ["Data Backup Solutions", "Backup Management", "Disaster Recovery", "Business Continuity", "Data Protection"],
              },
              {
                n: "05",
                t: "Software & Web Development",
                items: ["Custom Software Dev", "Web & Mobile Apps", "CRM & ERP Systems", "API Integration", "E-commerce & Maintenance"],
              },
              {
                n: "06",
                t: "Digital Marketing & SEO",
                items: ["Search Engine Optimization", "Google & Meta Ads", "LinkedIn Marketing", "AI-Powered SEO", "Performance Marketing"],
              },
            ].map((s) => (
              <div key={s.n} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="text-[11px] font-bold text-[#0f67a6]">{s.n}</div>
                <div className="text-xs font-extrabold text-slate-900">{s.t}</div>
                <ul className="mt-2 space-y-1 text-[10px] text-slate-600">
                  {s.items.map((x) => (
                    <li key={x}>• {x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-[#0f67a6] px-2.5 py-1 text-xs font-bold text-white">
                07
              </span>
              <span className="text-xs font-extrabold text-slate-900">
                AI &amp; Automation
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-slate-600">
              <div>• Workflow Automation &amp; AI Integration</div>
              <div>• Business Process &amp; WhatsApp Automation</div>
              <div>• IT Facility &amp; Infrastructure Support</div>
              <div>• Software Licensing &amp; Preventive Maintenance</div>
            </div>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE 7+: PROJECT OVERVIEW + DYNAMIC SCOPE OF WORK */}
      <InnerPageShell profile={profile}>
        <div className="space-y-4">
          <h2 className="text-2xl font-extrabold text-[#0f67a6]">Project Overview</h2>
          <p className="text-xs leading-5 text-slate-700">{overview}</p>

          <div>
            <div className="text-xs font-bold text-slate-900 underline">
              The project includes the following services:
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
              {quote.items.map((it, idx) => (
                <li key={idx}>{it.desc}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 pt-2">
            {quote.items.map((it, idx) => {
              const scope = it.scopeOfWork?.length
                ? it.scopeOfWork
                : [
                    `${it.desc} setup, configuration, and verification.`,
                    "Implementation aligned with approved project requirements.",
                    "Testing, quality assurance, and deployment review.",
                  ];
              const deliverables = it.deliverables?.length
                ? it.deliverables
                : [
                    `${it.desc} configured and verified.`,
                    "Documentation and handover confirmation.",
                  ];
              return (
                <div key={idx} className="space-y-1.5 border-t border-slate-100 pt-3">
                  <div className="text-xs font-bold text-slate-900">
                    {idx + 1}. {it.desc}
                  </div>
                  {it.pricingNote && (
                    <div className="text-[11px] font-semibold text-slate-700">
                      Pricing: {it.pricingNote}
                    </div>
                  )}
                  <div className="text-[11px] font-bold text-slate-800">Scope of Work</div>
                  <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-slate-700">
                    {scope.map((s, si) => (
                      <li key={si}>{s}</li>
                    ))}
                  </ul>
                  <div className="pt-1 text-[11px] font-bold text-slate-800">Deliverables</div>
                  <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-slate-700">
                    {deliverables.map((d, di) => (
                      <li key={di}>{d}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE: AMC TERMS & COST SUMMARY */}
      <InnerPageShell profile={profile}>
        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              Service / AMC Terms &amp; Conditions
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-700">
              {amcTerms.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-[#0f67a6]">Cost Summary</h2>
            <table className="mt-3 w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-left text-slate-900">
                  <th className="border border-slate-300 px-3 py-2 w-10">#</th>
                  <th className="border border-slate-300 px-3 py-2">Service</th>
                  <th className="border border-slate-300 px-3 py-2 w-16 text-center">Qty.</th>
                  <th className="border border-slate-300 px-3 py-2 w-32 text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                {quote.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-2">
                      <div className="font-medium text-slate-900">{it.desc}</div>
                      {it.pricingNote && (
                        <div className="text-[10px] italic text-slate-500">
                          {it.pricingNote}
                        </div>
                      )}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center">{it.qty}</td>
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {fmtAmt(it.qty * it.rate)}
                    </td>
                  </tr>
                ))}
                {discAmt > 0 && (
                  <tr>
                    <td colSpan={3} className="border border-slate-300 px-3 py-1.5 text-right text-slate-600">
                      Discount ({quote.discountPct}%)
                    </td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-emerald-700">
                      -{fmtAmt(discAmt)}
                    </td>
                  </tr>
                )}
                {taxAmt > 0 && (
                  <tr>
                    <td colSpan={3} className="border border-slate-300 px-3 py-1.5 text-right text-slate-600">
                      Tax / GST ({quote.taxPct}%)
                    </td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {fmtAmt(taxAmt)}
                    </td>
                  </tr>
                )}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td colSpan={3} className="border border-slate-300 px-3 py-2.5 text-right text-sm">
                    Total Amount
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 text-right text-sm">
                    {fmtAmt(grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE: PAYMENT TERMS & PROJECT TIMELINE */}
      <InnerPageShell profile={profile}>
        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
              Payment Terms
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-700">
              {paymentTerms.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            {quote.milestones.length > 0 && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <span className="font-bold text-slate-800">Payment Milestones: </span>
                {quote.milestones.map((m) => `${m.name} (${m.pct}%)`).join(" · ")}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
              Project Timeline
            </h3>
            <table className="mt-2 w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-left text-slate-900">
                  <th className="border border-slate-300 px-3 py-2">Service</th>
                  <th className="border border-slate-300 px-3 py-2 w-56">Estimated Timeline</th>
                </tr>
              </thead>
              <tbody>
                {quote.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-3 py-2">{it.desc}</td>
                    <td className="border border-slate-300 px-3 py-2">
                      {it.timeline?.trim() || "1–2 Weeks"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-700">
              <span className="font-bold">Note:</span> The timeline is subject to timely
              receipt of payment, required account access, authorization, and
              cooperation from the client. Third-party service activation and renewal
              timelines may vary.
            </p>
          </div>
        </div>
      </InnerPageShell>

      {/* PAGE: TERMS & CONDITIONS */}
      <InnerPageShell profile={profile}>
        <div className="space-y-5">
          <h2 className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
            Terms &amp; Conditions
          </h2>
          {termsSections.map((sec, idx) => (
            <div key={idx}>
              <h3 className="text-xs font-bold text-slate-900">{sec.title}</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-700">
                {sec.bullets.map((b, bi) => (
                  <li key={bi}>{b}</li>
                ))}
              </ul>
            </div>
          ))}
          {quote.notes && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <span className="font-bold text-slate-900">Additional Notes: </span>
              {quote.notes}
            </div>
          )}
        </div>
      </InnerPageShell>
    </div>
  );
}
