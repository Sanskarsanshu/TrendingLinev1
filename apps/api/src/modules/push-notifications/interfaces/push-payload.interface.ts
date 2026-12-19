export type PushNotificationType =
  | "ARTICLE_PUBLISHED"
  | "BREAKING_NEWS"
  | "CATEGORY_UPDATE"
  | "WEEKLY_DIGEST"
  | "GOVT_JOB_ALERT"
  | "SYSTEM_ANNOUNCEMENT";

export interface WebPushPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  type: PushNotificationType;
  image?: string | null;
  tag?: string;
}

export interface PushPreferenceState {
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  breakingNewsEnabled: boolean;
  articlePublishedEnabled: boolean;
  categoryUpdatesEnabled: boolean;
  weeklyDigestEnabled: boolean;
}

export interface SafePushDeviceView {
  id: string;
  deviceLabel: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface PushStatusResponse {
  serverConfigured: boolean;
  enabled: boolean;
  deviceCount: number;
  devices: SafePushDeviceView[];
  preferences: PushPreferenceState;
}

export interface PushDeliverySummary {
  targeted: number;
  sent: number;
  deactivated: number;
  retried: number;
  failed: number;
}
