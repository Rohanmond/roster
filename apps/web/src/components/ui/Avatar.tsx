import { TONES, type Tone } from "@/lib/tones";

const sizeClass = {
  /** Table rows, cards and the account menu. */
  small: "size-6 text-small",
  /** The open contact's header. */
  large: "size-10 text-body",
} as const;

/** Initials on a tint. Decorative: the name always sits next to it. */
export function Avatar({
  initials,
  tone,
  size = "small",
}: {
  initials: string;
  tone: Tone;
  size?: keyof typeof sizeClass;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-medium ${sizeClass[size]} ${TONES[tone].tint}`}
    >
      {initials}
    </span>
  );
}
