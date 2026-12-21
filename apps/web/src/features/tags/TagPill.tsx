import { X } from "lucide-react";
import { TONES, tagTone } from "@/lib/tones";

/**
 * A tag as the design spec draws it: a dot and the name on a tint. With
 * `onRemove` it gets a small × button, named "Remove {tag}" for screen readers.
 */
export function TagPill({
  name,
  onRemove,
  removing = false,
}: {
  name: string;
  onRemove?: () => void;
  /** The remove request is running: the × is off. */
  removing?: boolean;
}) {
  const tone = TONES[tagTone(name)];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-1.5 text-small font-medium ${tone.tint}`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${tone.dot}`}
      />
      {name}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          disabled={removing}
          onClick={onRemove}
          className="-mr-1 inline-flex size-5 items-center justify-center rounded hover:bg-state-pressed focus-visible:outline-2 focus-visible:outline-accent-default disabled:opacity-50"
        >
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
