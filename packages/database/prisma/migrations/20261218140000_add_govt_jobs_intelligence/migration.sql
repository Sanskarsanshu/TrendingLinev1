-- CreateEnum
CREATE TYPE "GovtNoticeType" AS ENUM ('JOB_NOTIFICATION', 'RESULT', 'ADMIT_CARD', 'ANSWER_KEY', 'SYLLABUS', 'EXAM_DATE', 'EXAM_CITY_SLIP', 'APPLICATION_CORRECTION', 'INTERVIEW', 'DOCUMENT_VERIFICATION', 'FINAL_SELECTION', 'CANCELLATION', 'DATE_EXTENSION', 'OTHER');

-- CreateEnum
CREATE TYPE "GovtVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING_VERIFICATION', 'OFFICIALLY_VERIFIED', 'CORRECTED', 'WITHDRAWN', 'REJECTED');

-- CreateEnum
CREATE TYPE "GovtPublicationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "GovtSourceType" AS ENUM ('OFFICIAL_GOVERNMENT', 'OFFICIAL_EXAM_AUTHORITY', 'GOVERNMENT_EMPLOYMENT_PORTAL', 'THIRD_PARTY_RSS', 'THIRD_PARTY_WEBSITE');

-- CreateEnum
CREATE TYPE "GovtSyncStatus" AS ENUM ('RUNNING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED');

-- CreateTable
CREATE TABLE "govt_sources" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "source_type" "GovtSourceType" NOT NULL,
    "extraction_method" VARCHAR(30) NOT NULL DEFAULT 'RSS',
    "base_url" TEXT NOT NULL,
    "feed_url" TEXT NOT NULL,
    "allowed_domains" TEXT[],
    "default_department" VARCHAR(80),
    "default_state" VARCHAR(80),
    "polling_interval_minutes" INTEGER NOT NULL DEFAULT 30,
    "rate_limit_per_minute" INTEGER NOT NULL DEFAULT 6,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_official_authority" BOOLEAN NOT NULL DEFAULT false,
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "circuit_open_until" TIMESTAMP(3),
    "last_sync_at" TIMESTAMP(3),
    "last_success_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "govt_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_notices" (
    "id" UUID NOT NULL,
    "external_key" VARCHAR(255) NOT NULL,
    "advertisement_number" VARCHAR(120),
    "title" VARCHAR(350) NOT NULL,
    "slug" VARCHAR(240) NOT NULL,
    "type" "GovtNoticeType" NOT NULL DEFAULT 'JOB_NOTIFICATION',
    "department" VARCHAR(100) NOT NULL,
    "organization" VARCHAR(200) NOT NULL,
    "state" VARCHAR(80),
    "employment_type" VARCHAR(80),
    "qualification" VARCHAR(200),
    "vacancies_count" INTEGER,
    "vacancies_text" VARCHAR(200),
    "age_limit_min" INTEGER,
    "age_limit_max" INTEGER,
    "age_relaxation" TEXT,
    "application_fee" TEXT,
    "selection_process" TEXT,
    "exam_pattern" TEXT,
    "application_start_date" TIMESTAMP(3),
    "last_date" TIMESTAMP(3),
    "exam_date" TIMESTAMP(3),
    "result_date" TIMESTAMP(3),
    "official_url" TEXT,
    "apply_url" TEXT,
    "syllabus_url" TEXT,
    "admit_card_url" TEXT,
    "result_url" TEXT,
    "answer_key_url" TEXT,
    "notification_pdf_url" TEXT,
    "source_name" VARCHAR(140) NOT NULL,
    "source_id" UUID,
    "summary" TEXT,
    "field_evidence_json" JSONB,
    "extra_metadata_json" JSONB,
    "source_confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "verification_status" "GovtVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "status" "GovtPublicationStatus" NOT NULL DEFAULT 'PUBLISHED',
    "current_revision" INTEGER NOT NULL DEFAULT 1,
    "verified_by_id" UUID,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_verified_at" TIMESTAMP(3),
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "govt_notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_source_items" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "notice_id" UUID,
    "external_id" VARCHAR(255) NOT NULL,
    "title" VARCHAR(400) NOT NULL,
    "raw_url" TEXT NOT NULL,
    "resolved_official_url" TEXT,
    "advertisement_number" VARCHAR(120),
    "content_hash" VARCHAR(128) NOT NULL,
    "extracted_json" JSONB,
    "published_at" TIMESTAMP(3),
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "govt_source_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_notice_revisions" (
    "id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "previous_data" JSONB NOT NULL,
    "updated_data" JSONB NOT NULL,
    "change_summary" TEXT NOT NULL,
    "source_item_id" UUID,
    "changed_by_id" UUID,
    "verification_status" "GovtVerificationStatus" NOT NULL,
    "effective_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "govt_notice_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_exam_events" (
    "id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "event_type" VARCHAR(60) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "department" VARCHAR(100) NOT NULL,
    "state" VARCHAR(80),
    "event_date" TIMESTAMP(3),
    "date_label" VARCHAR(100),
    "is_tentative" BOOLEAN NOT NULL DEFAULT false,
    "is_revised" BOOLEAN NOT NULL DEFAULT false,
    "supporting_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "govt_exam_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_sync_runs" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "status" "GovtSyncStatus" NOT NULL DEFAULT 'RUNNING',
    "triggered_by" VARCHAR(40) NOT NULL DEFAULT 'SCHEDULED',
    "fetched_count" INTEGER NOT NULL DEFAULT 0,
    "inserted_count" INTEGER NOT NULL DEFAULT 0,
    "updated_count" INTEGER NOT NULL DEFAULT 0,
    "skipped_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "duration_ms" INTEGER,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "govt_sync_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_notice_categories" (
    "id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "tag" VARCHAR(80) NOT NULL,

    CONSTRAINT "govt_notice_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_notification_deliveries" (
    "id" UUID NOT NULL,
    "notice_id" UUID,
    "recipient_user_id" UUID NOT NULL,
    "event_type" VARCHAR(60) NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'IN_APP',
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "idempotency_key" VARCHAR(255) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'SENT',
    "error_message" TEXT,
    "delivered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "govt_notification_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "govt_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "scope_type" VARCHAR(40) NOT NULL,
    "scope_value" VARCHAR(160) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "govt_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "govt_sources_key_key" ON "govt_sources"("key");

-- CreateIndex
CREATE INDEX "govt_sources_is_active_source_type_idx" ON "govt_sources"("is_active", "source_type");

-- CreateIndex
CREATE UNIQUE INDEX "govt_notices_external_key_key" ON "govt_notices"("external_key");

-- CreateIndex
CREATE UNIQUE INDEX "govt_notices_slug_key" ON "govt_notices"("slug");

-- CreateIndex
CREATE INDEX "govt_notices_type_published_at_idx" ON "govt_notices"("type", "published_at");

-- CreateIndex
CREATE INDEX "govt_notices_department_last_date_idx" ON "govt_notices"("department", "last_date");

-- CreateIndex
CREATE INDEX "govt_notices_verification_status_status_idx" ON "govt_notices"("verification_status", "status");

-- CreateIndex
CREATE INDEX "govt_notices_advertisement_number_idx" ON "govt_notices"("advertisement_number");

-- CreateIndex
CREATE INDEX "govt_notices_is_pinned_published_at_idx" ON "govt_notices"("is_pinned", "published_at");

-- CreateIndex
CREATE INDEX "govt_source_items_notice_id_idx" ON "govt_source_items"("notice_id");

-- CreateIndex
CREATE INDEX "govt_source_items_content_hash_idx" ON "govt_source_items"("content_hash");

-- CreateIndex
CREATE UNIQUE INDEX "govt_source_items_source_id_external_id_key" ON "govt_source_items"("source_id", "external_id");

-- CreateIndex
CREATE INDEX "govt_notice_revisions_notice_id_detected_at_idx" ON "govt_notice_revisions"("notice_id", "detected_at");

-- CreateIndex
CREATE UNIQUE INDEX "govt_notice_revisions_notice_id_revision_number_key" ON "govt_notice_revisions"("notice_id", "revision_number");

-- CreateIndex
CREATE INDEX "govt_exam_events_event_date_department_idx" ON "govt_exam_events"("event_date", "department");

-- CreateIndex
CREATE INDEX "govt_exam_events_notice_id_idx" ON "govt_exam_events"("notice_id");

-- CreateIndex
CREATE INDEX "govt_sync_runs_source_id_started_at_idx" ON "govt_sync_runs"("source_id", "started_at");

-- CreateIndex
CREATE INDEX "govt_sync_runs_status_started_at_idx" ON "govt_sync_runs"("status", "started_at");

-- CreateIndex
CREATE INDEX "govt_notice_categories_tag_idx" ON "govt_notice_categories"("tag");

-- CreateIndex
CREATE UNIQUE INDEX "govt_notice_categories_notice_id_tag_key" ON "govt_notice_categories"("notice_id", "tag");

-- CreateIndex
CREATE UNIQUE INDEX "govt_notification_deliveries_idempotency_key_key" ON "govt_notification_deliveries"("idempotency_key");

-- CreateIndex
CREATE INDEX "govt_notification_deliveries_recipient_user_id_created_at_idx" ON "govt_notification_deliveries"("recipient_user_id", "created_at");

-- CreateIndex
CREATE INDEX "govt_subscriptions_scope_type_scope_value_idx" ON "govt_subscriptions"("scope_type", "scope_value");

-- CreateIndex
CREATE UNIQUE INDEX "govt_subscriptions_user_id_scope_type_scope_value_key" ON "govt_subscriptions"("user_id", "scope_type", "scope_value");

-- AddForeignKey
ALTER TABLE "govt_notices" ADD CONSTRAINT "govt_notices_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "govt_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notices" ADD CONSTRAINT "govt_notices_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_source_items" ADD CONSTRAINT "govt_source_items_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "govt_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_source_items" ADD CONSTRAINT "govt_source_items_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "govt_notices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notice_revisions" ADD CONSTRAINT "govt_notice_revisions_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "govt_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notice_revisions" ADD CONSTRAINT "govt_notice_revisions_source_item_id_fkey" FOREIGN KEY ("source_item_id") REFERENCES "govt_source_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notice_revisions" ADD CONSTRAINT "govt_notice_revisions_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_exam_events" ADD CONSTRAINT "govt_exam_events_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "govt_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_sync_runs" ADD CONSTRAINT "govt_sync_runs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "govt_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notice_categories" ADD CONSTRAINT "govt_notice_categories_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "govt_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notification_deliveries" ADD CONSTRAINT "govt_notification_deliveries_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "govt_notices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_notification_deliveries" ADD CONSTRAINT "govt_notification_deliveries_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "govt_subscriptions" ADD CONSTRAINT "govt_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
