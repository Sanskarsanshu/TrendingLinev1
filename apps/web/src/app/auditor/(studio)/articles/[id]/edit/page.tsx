"use client";

import { useParams } from "next/navigation";
import { ArticleComposerForm } from "@/components/auditor/ArticleComposerForm";

export default function AuditorEditArticlePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  return <ArticleComposerForm mode="edit" articleId={id} />;
}
