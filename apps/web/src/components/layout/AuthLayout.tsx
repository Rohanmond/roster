import { Diamond } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Sign-in and sign-up, as in Figma A1 and A2: the wordmark centred above one
 * card that holds the title, a line about the page and the form, then the
 * link to the other page under the card. 380 px wide, with 16 px side
 * padding on phones; centred in the window from 768 px up.
 */
export function AuthLayout({
  eyebrow,
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description: string;
  eyebrow?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh justify-center bg-surface-canvas px-4 py-12 md:items-center">
      <div className="flex w-full max-w-95 flex-col items-center gap-6">
        <p className="flex items-center gap-2 font-serif text-3xl leading-none">
          <Diamond size={16} aria-hidden="true" className="fill-current" />
          Roster
        </p>
        <section className="flex w-full flex-col gap-4 rounded-xl border border-border-default bg-surface-default p-5 shadow-sm md:p-7">
          <div className="flex flex-col gap-2">
            {eyebrow}
            <h1 className="text-page-title">{title}</h1>
            <p className="text-text-muted">{description}</p>
          </div>
          {children}
        </section>
        {footer && <p className="text-center text-text-muted">{footer}</p>}
      </div>
    </main>
  );
}
