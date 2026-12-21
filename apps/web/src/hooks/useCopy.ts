import { useEffect, useState } from "react";

const CONFIRM_MS = 2000;

/**
 * Copies text to the clipboard. `copied` is true for two seconds after, so a
 * button can say "Copied" and a second copy is announced again.
 */
export function useCopy() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return { copied, copy };
}
