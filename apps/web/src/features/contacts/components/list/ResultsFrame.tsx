import { type ReactNode, useEffect, useRef } from "react";

/**
 * Fills the rest of the page. Only the middle scrolls, so the toolbar above
 * and the pager below stay in place. When `scrollKey` changes (another page,
 * search or filter), the middle scrolls back to the top, so Next never lands
 * at the bottom of the new page.
 */
export function ResultsFrame({
  refreshing,
  scrollKey,
  footer,
  children,
}: {
  refreshing: boolean;
  scrollKey?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [scrollKey]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RefreshBar active={refreshing} />
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        {children}
      </div>
      {footer}
    </div>
  );
}

/**
 * A thin accent line under the toolbar while new results load. It slides, so
 * it reads as "working"; with reduced motion it is a still line. Always 2 px
 * tall, so nothing jumps when it appears.
 */
function RefreshBar({ active }: { active: boolean }) {
  if (!active) return <div className="h-0.5 shrink-0" />;
  return (
    <div
      role="progressbar"
      aria-label="Loading contacts"
      className="relative h-0.5 shrink-0 overflow-hidden"
    >
      <div className="absolute inset-y-0 w-1/3 bg-accent-default motion-safe:animate-[slide_1s_ease-in-out_infinite] motion-reduce:w-full" />
    </div>
  );
}
