import { TONES, type Tone } from "@/lib/tones";

/** Initials on a tint. Decorative: the name always sits next to it. */
export function Avatar({ initials, tone }: { initials: string; tone: Tone }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-small font-medium ${TONES[tone].tint}`}
    >
      {initials}
    </span>
  );
}
