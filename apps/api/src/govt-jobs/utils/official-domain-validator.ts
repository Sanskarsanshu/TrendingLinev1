const OFFICIAL_AUTHORITY_DOMAINS = [
  "gov.in",
  "nic.in",
  "ibps.in",
  "nta.ac.in",
  "sbi.co.in",
  "rbi.org.in",
  "isro.gov.in",
  "upsc.gov.in",
  "ssc.gov.in",
  "rrbapply.gov.in",
  "indianrailways.gov.in",
  "ncs.gov.in",
  "employmentnews.gov.in",
  "pib.gov.in",
  "kpsc.kar.nic.in",
] as const;

export function extractHostname(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isOfficialGovernmentDomain(rawUrl?: string | null): boolean {
  const host = extractHostname(rawUrl);
  if (!host) return false;
  return OFFICIAL_AUTHORITY_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

export function isHostInAllowlist(
  rawUrl: string,
  allowedDomains: string[],
): boolean {
  const host = extractHostname(rawUrl);
  if (!host || allowedDomains.length === 0) return false;
  return allowedDomains.some((rawDomain) => {
    const clean = rawDomain.trim().toLowerCase();
    if (!clean) return false;
    return host === clean || host.endsWith(`.${clean}`);
  });
}
