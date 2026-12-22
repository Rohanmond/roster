import type { ChangeEvent } from "react";
import { InlineLoadError } from "@/components/ui/InlineLoadError";
import { InlineLoading } from "@/components/ui/InlineLoading";
import { sameTag } from "@/features/contacts/utils/listQuery";
import { TagDot } from "@/features/tags/components/TagDot";
import { useTags } from "@/features/tags/hooks/useTags";
import { useOnline } from "@/hooks/useOnline";
import { sectionLabel } from "./panelClasses";

/**
 * The filter menu's tags: any number of checkboxes. It mounts with the menu,
 * so opening the menu asks again for tags that failed to load. With no tag to
 * offer there is no section at all.
 */
export function TagField({
  chosen,
  onChange,
  onRetryFocus,
}: {
  chosen: string[];
  onChange: (tags: string[]) => void;
  onRetryFocus: () => void;
}) {
  const online = useOnline();
  const tagsQuery = useTags();
  const isChosen = (name: string) => chosen.some((tag) => sameTag(tag, name));
  // A tag can lose its last contact while chosen. Keep its checkbox until cleared.
  const tags = (tagsQuery.data ?? []).filter(
    (tag) => !tag.unused || isChosen(tag.name),
  );
  const loading = online && tagsQuery.isFetching && tags.length === 0;
  const failed = tagsQuery.isError && !tagsQuery.isFetching && tags.length === 0;

  /** Each box carries its tag name as its value. */
  function onToggle(event: ChangeEvent<HTMLInputElement>) {
    const { value: name, checked } = event.target;
    onChange(
      checked ? [...chosen, name] : chosen.filter((tag) => !sameTag(tag, name)),
    );
  }

  /** The result can be empty, so return focus to the stable menu trigger. */
  function retry() {
    onRetryFocus();
    void tagsQuery.refetch();
  }

  if (!loading && !failed && tags.length === 0) return null;

  return (
    <fieldset className="flex min-w-0 flex-col py-2">
      <legend className={`${sectionLabel} px-3 pt-2 pb-1`}>Tag</legend>
      {(loading || failed) && (
        <div className="flex min-h-11 items-center px-3 md:min-h-8">
          {loading && <InlineLoading>Loading tags…</InlineLoading>}
          {failed && (
            <InlineLoadError onRetry={retry}>Couldn’t load tags.</InlineLoadError>
          )}
        </div>
      )}
      {tags.map((tag) => (
        <label
          key={tag.id}
          className="flex min-h-11 items-center gap-2 px-3 hover:bg-state-hover md:min-h-8"
        >
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-accent-default"
            checked={isChosen(tag.name)}
            value={tag.name}
            onChange={onToggle}
          />
          <TagDot tag={tag.name} />
          <span className="min-w-0 truncate" title={tag.name}>
            {tag.name}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
