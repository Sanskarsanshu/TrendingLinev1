export interface ConfiguredGovtSource {
  id: string;
  key: string;
  name: string;
  sourceType: string;
  extractionMethod: string;
  baseUrl: string;
  feedUrl: string;
  allowedDomains: string[];
  defaultDepartment: string | null;
  defaultState: string | null;
  isOfficialAuthority: boolean;
}

export interface RawFetchedNotice {
  externalId: string;
  title: string;
  rawUrl: string;
  officialUrl?: string | null;
  applyUrl?: string | null;
  notificationPdfUrl?: string | null;
  description: string;
  publishedAt: Date | null;
  categories: string[];
  departmentHint?: string | null;
  stateHint?: string | null;
  advertisementNumber?: string | null;
  rawDatesText?: string | null;
}

export type SafeFetchTextFn = (
  url: string,
  options?: { allowedDomains?: string[]; timeoutMs?: number },
) => Promise<{ finalUrl: string; contentType: string; body: string }>;

export interface GovtSourceAdapter {
  readonly sourceKey: string;
  fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]>;
}
