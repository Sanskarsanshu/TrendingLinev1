"use client";

import { useParams } from "next/navigation";
import { ArticleComposerForm } from "@/components/editor/ArticleComposerForm";

export default function EditorEditArticlePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  return <ArticleComposerForm mode="edit" articleId={id} />;
}
