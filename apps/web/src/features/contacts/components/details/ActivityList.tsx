import type { ActivityItem } from "@roster/shared";
import { History, Pencil, RefreshCw, Tag, X } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/features/auth/hooks/useSession";
import { TagPill } from "@/features/tags/components/TagPill";
import { describeActivity } from "@/features/contacts/utils/activity";
import { formatActivityTime, formatExact } from "@/features/contacts/utils/format";
import type { useActivity } from "@/features/contacts/hooks/useContact";

/** "Recent activity": every field edit and tag change, newest first (R14). */
export function ActivityList({
  query,
}: {
  query: ReturnType<typeof useActivity>;
}) {
  const { data: user } = useSession();
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const loading = query.isPending;
  const empty = !loading && !query.isError && items.length === 0;
  const moreLabel = query.isFetchingNextPage ? "Loading…" : "Show more";

  function loadMore() {
    void query.fetchNextPage();
  }

  function retry() {
    if (query.isFetchNextPageError) loadMore();
    else void query.refetch();
  }

  return (
    <section aria-labelledby="activity-heading" className="px-5 py-5">
      <h3
        id="activity-heading"
        className="mb-3 flex items-center gap-2 font-semibold"
      >
        <History size={16} aria-hidden="true" />
        Recent activity
      </h3>
      {loading && <p className="text-text-muted">Loading activity…</p>}
      {empty && (
        <p className="text-text-muted">
          No activity yet. Edits and tag changes appear here.
        </p>
      )}
      <ol className="flex flex-col">
        {items.map((item) => (
          <ActivityEntry key={item.id} item={item} userId={user?.id} />
        ))}
      </ol>
      {query.isError && (
        <div className="flex flex-col items-start gap-2">
          <Banner>
            {query.isFetchNextPageError
              ? "Couldn’t load older activity."
              : "Couldn’t load activity."}
          </Banner>
          <Button onClick={retry} disabled={query.isFetching}>
            <RefreshCw size={14} aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
      {query.hasNextPage && !query.isError && (
        <Button className="mt-2" disabled={query.isFetching} onClick={loadMore}>
          {moreLabel}
        </Button>
      )}
    </section>
  );
}

const ENTRY_ICON = { CONTACT_UPDATED: Pencil, TAG_ADDED: Tag, TAG_REMOVED: X };

/** One entry: who did what and when, then the changed fields or the tag. */
function ActivityEntry({
  item,
  userId,
}: {
  item: ActivityItem;
  userId: string | undefined;
}) {
  const text = describeActivity(item, userId);
  const Icon = ENTRY_ICON[item.type];
  const tag = text.tagName && (
    <span className="mt-1.5 flex">
      <TagPill name={text.tagName} />
    </span>
  );

  return (
    <li className="relative flex gap-3 pb-4 before:absolute before:top-7 before:bottom-0 before:left-3 before:w-px before:bg-border-subtle last:before:hidden">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-default text-text-muted">
        <Icon size={12} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 wrap-anywhere">
            <span className="font-medium">{text.who}</span>{" "}
            <span className="text-text-muted">{text.what}</span>
          </span>
          <time
            dateTime={item.createdAt}
            title={formatExact(item.createdAt)}
            className="shrink-0 font-mono text-small text-text-muted"
          >
            {formatActivityTime(item.createdAt)}
          </time>
        </p>
        <dl className="mt-1 flex flex-col gap-1 text-small">
          {text.lines.map((line) => (
            <div key={line.field} className="flex flex-wrap gap-x-2">
              <dt className="w-16 shrink-0 text-text-muted">{line.label}</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-1.5">
                <s
                  className="max-w-full wrap-anywhere text-text-muted md:truncate"
                  title={line.from}
                >
                  {line.from}
                </s>
                {/* One piece, so the arrow never ends up on a line alone. */}
                <span className="flex max-w-full items-center gap-1.5">
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">changed to</span>
                  <span
                    className="min-w-0 wrap-anywhere md:truncate"
                    title={line.to}
                  >
                    {line.to}
                  </span>
                </span>
              </dd>
            </div>
          ))}
        </dl>
        {tag}
      </div>
    </li>
  );
}
