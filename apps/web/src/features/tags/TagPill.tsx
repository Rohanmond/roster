import { X } from "lucide-react";
import { TONES, tagTone } from "@/lib/tones";

/**
 * A tag as the design spec draws it: a dot and the name on a tint. With
 * `onRemove` it gets a small × button, named "Remove {tag}" for screen readers.
 */
export function TagPill({
  name,
  compact = false,
  onRemove,
  removing = false,
}: {
  name: string;
  compact?: boolean;
  onRemove?: () => void;
  /** The remove request is running: the × is off. */
  removing?: boolean;
}) {
  const tone = TONES[tagTone(name)];
  const width = compact ? "max-w-24" : "max-w-full";
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1 rounded px-1.5 text-small font-medium ${width} ${tone.tint}`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
      />
      <span className={compact ? "truncate" : "wrap-anywhere"}>{name}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          disabled={removing}
          onClick={onRemove}
          className="-mr-1 inline-flex size-5 shrink-0 items-center justify-center rounded hover:bg-state-pressed focus-visible:outline-2 focus-visible:outline-accent-default disabled:opacity-50"
        >
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
