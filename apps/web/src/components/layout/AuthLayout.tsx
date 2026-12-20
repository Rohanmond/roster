import type { ReactNode } from "react";

/** One 360 px column, centred, with 16 px side padding on phones. */
export function AuthLayout({
  title,
  footer,
  children,
}: {
  title: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-start justify-center bg-surface-canvas px-4 pt-24">
      <div className="flex w-full max-w-90 flex-col gap-6">
        <p className="font-serif text-3xl leading-none">Roster</p>
        <h1 className="text-page-title">{title}</h1>
        {children}
        <p className="text-text-muted">{footer}</p>
      </div>
    </main>
  );
}
