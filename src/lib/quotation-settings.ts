export type QuotationTemplateOption = "option1" | "option2";

export type CorporateProfileConfig = {
  companyName: string;
  tagline: string;
  website: string;
  email: string;
  phone: string;
  address: string;
  signatoryName: string;
  signatoryTitle: string;
  signatoryPhone: string;
  signatoryEmail: string;
};

export type QuotationTemplateSettings = {
  defaultTemplate: QuotationTemplateOption;
  allowPerQuoteOverride: boolean;
  companyProfile: CorporateProfileConfig;
};

export const DEFAULT_QUOTATION_TEMPLATE_SETTINGS: QuotationTemplateSettings = {
  defaultTemplate: "option1",
  allowPerQuoteOverride: true,
  companyProfile: {
    companyName: "NOVA TECH DIGITAL SOLUTIONS",
    tagline: "Innovating your Digital Future",
    website: "www.novatecho.com",
    email: "hello@novatecho.com",
    phone: "+971 58 537 0560",
    address: "Sharjah - Dubai, United Arab Emirates",
    signatoryName: "Shoaib Shaikh Mohammed",
    signatoryTitle: "Sn. Accounts Manager",
    signatoryPhone: "+971 50 317 6040",
    signatoryEmail: "hello@novatecho.com",
  },
};

export function normalizeQuotationTemplateSettings(
  raw: unknown
): QuotationTemplateSettings {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const prof = (
    src.companyProfile && typeof src.companyProfile === "object"
      ? src.companyProfile
      : {}
  ) as Record<string, unknown>;
  const def = DEFAULT_QUOTATION_TEMPLATE_SETTINGS;
  return {
    defaultTemplate: src.defaultTemplate === "option2" ? "option2" : "option1",
    allowPerQuoteOverride:
      typeof src.allowPerQuoteOverride === "boolean"
        ? src.allowPerQuoteOverride
        : def.allowPerQuoteOverride,
    companyProfile: {
      companyName: String(prof.companyName ?? def.companyProfile.companyName),
      tagline: String(prof.tagline ?? def.companyProfile.tagline),
      website: String(prof.website ?? def.companyProfile.website),
      email: String(prof.email ?? def.companyProfile.email),
      phone: String(prof.phone ?? def.companyProfile.phone),
      address: String(prof.address ?? def.companyProfile.address),
      signatoryName: String(prof.signatoryName ?? def.companyProfile.signatoryName),
      signatoryTitle: String(prof.signatoryTitle ?? def.companyProfile.signatoryTitle),
      signatoryPhone: String(prof.signatoryPhone ?? def.companyProfile.signatoryPhone),
      signatoryEmail: String(prof.signatoryEmail ?? def.companyProfile.signatoryEmail),
    },
  };
}
