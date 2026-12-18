export const USER_ROLES = ['READER', 'EDITOR', 'SUPER_ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'BANNED',
  'DELETED',
] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const EDITOR_PERMISSIONS = [
  'article:create',
  'article:edit_own',
  'article:publish',
  'article:schedule',
  'article:unpublish_own',
  'comment:moderate_assigned',
  'moderation_case:create',
  'analytics:view_own',
] as const;
export type EditorPermissionKey = (typeof EDITOR_PERMISSIONS)[number];

export const ARTICLE_STATUSES = [
  'DRAFT',
  'IN_REVIEW',
  'SCHEDULED',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
  'TRASHED',
] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const COMMENT_STATUSES = [
  'VISIBLE',
  'HIDDEN',
  'PENDING',
  'REMOVED',
] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];

export const MODERATION_CASE_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'RESOLVED',
] as const;
export type ModerationCaseStatus = (typeof MODERATION_CASE_STATUSES)[number];

export const MODERATION_SEVERITIES = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
] as const;
export type ModerationSeverity = (typeof MODERATION_SEVERITIES)[number];

export const AD_PLACEMENT_SLOTS = [
  'HOME_TOP_BANNER',
  'HOME_SIDEBAR',
  'ARTICLE_SIDEBAR',
  'ARTICLE_INLINE_1',
  'ARTICLE_INLINE_2',
  'CATEGORY_BANNER',
  'FOOTER_BANNER',
  'SPONSORED_ARTICLE',
] as const;
export type AdPlacementSlot = (typeof AD_PLACEMENT_SLOTS)[number];

export const GOVT_NOTICE_TYPES = [
  'JOB_NOTIFICATION',
  'RESULT',
  'ADMIT_CARD',
  'ANSWER_KEY',
  'SYLLABUS',
  'EXAM_DATE',
  'EXAM_CITY_SLIP',
  'APPLICATION_CORRECTION',
  'INTERVIEW',
  'DOCUMENT_VERIFICATION',
  'FINAL_SELECTION',
  'CANCELLATION',
  'DATE_EXTENSION',
  'OTHER',
] as const;
export type GovtNoticeType = (typeof GOVT_NOTICE_TYPES)[number];

export const GOVT_VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'PENDING_VERIFICATION',
  'OFFICIALLY_VERIFIED',
  'CORRECTED',
  'WITHDRAWN',
  'REJECTED',
] as const;
export type GovtVerificationStatus = (typeof GOVT_VERIFICATION_STATUSES)[number];

export const GOVT_PUBLICATION_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'ARCHIVED',
  'REJECTED',
] as const;
export type GovtPublicationStatus = (typeof GOVT_PUBLICATION_STATUSES)[number];

export const GOVT_SOURCE_TYPES = [
  'OFFICIAL_GOVERNMENT',
  'OFFICIAL_EXAM_AUTHORITY',
  'GOVERNMENT_EMPLOYMENT_PORTAL',
  'THIRD_PARTY_RSS',
  'THIRD_PARTY_WEBSITE',
] as const;
export type GovtSourceType = (typeof GOVT_SOURCE_TYPES)[number];

export const GOVT_SYNC_STATUSES = [
  'RUNNING',
  'SUCCESS',
  'PARTIAL_SUCCESS',
  'FAILED',
] as const;
export type GovtSyncStatus = (typeof GOVT_SYNC_STATUSES)[number];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export interface JwtAccessPayload {
  sub: string;
  role: UserRole;
  sessionId: string;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
  jti: string;
}
