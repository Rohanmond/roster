import { TONES, tagTone } from "@/lib/tones";

/** A tag's dot, in the same colour as its pills in the table. */
export function TagDot({
  tag,
  className = "",
}: {
  tag: string;
  className?: string;
}) {
  const color = TONES[tagTone(tag)].dot;
  return (
    <span
      aria-hidden="true"
      className={`size-1.5 shrink-0 rounded-full ${color} ${className}`}
    />
  );
}
