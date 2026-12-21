/** The design spec's tag and avatar colours. */

/**
 * The design spec's five tag tones. Class names are written out in full so
 * Tailwind can see them; never build them from strings.
 */
export const TONES = {
  lead: {
    tint: "bg-tag-lead-bg text-tag-lead-fg",
    dot: "bg-tag-lead-dot",
  },
  customer: {
    tint: "bg-tag-customer-bg text-tag-customer-fg",
    dot: "bg-tag-customer-dot",
  },
  prospect: {
    tint: "bg-tag-prospect-bg text-tag-prospect-fg",
    dot: "bg-tag-prospect-dot",
  },
  vip: { tint: "bg-tag-vip-bg text-tag-vip-fg", dot: "bg-tag-vip-dot" },
  other: {
    tint: "bg-tag-other-bg text-tag-other-fg",
    dot: "bg-tag-other-dot",
  },
} as const;

export type Tone = keyof typeof TONES;

const AVATAR_TONES: Tone[] = ["lead", "customer", "prospect", "vip", "other"];

/** A tint picked from the ID, so a contact always keeps the same colour. */
export function avatarTone(id: string): Tone {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? "other";
}

/** The seed's four tags have their own colour. Any other tag is sand. */
const TONE_BY_TAG: Record<string, Tone> = {
  lead: "lead",
  customer: "customer",
  prospect: "prospect",
  vip: "vip",
};

export function tagTone(name: string): Tone {
  return TONE_BY_TAG[name.toLowerCase()] ?? "other";
}
