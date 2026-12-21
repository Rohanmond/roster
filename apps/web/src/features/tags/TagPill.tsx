import { TONES, tagTone } from "@/lib/tones";

/** A tag as the design spec draws it: a dot and the name on a tint. */
export function TagPill({ name }: { name: string }) {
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
    </span>
  );
}
