import { PushPermissionPrompt } from "@/components/reader/PushPermissionPrompt";
import { ReaderHeader } from "@/components/reader/ReaderHeader";
import { ReaderFooter } from "@/components/reader/ReaderFooter";

export default function ReaderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <ReaderHeader />
      <main className="flex-1">{children}</main>
      <PushPermissionPrompt />
      <ReaderFooter />
    </div>
  );
}
