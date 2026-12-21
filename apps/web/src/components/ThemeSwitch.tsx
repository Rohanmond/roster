import { type LucideIcon, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { setTheme, type Theme } from "@/lib/theme";

const CHOICES: { theme: Theme; label: string; Icon: LucideIcon }[] = [
  { theme: "system", label: "System", Icon: Monitor },
  { theme: "light", label: "Light", Icon: Sun },
  { theme: "dark", label: "Dark", Icon: Moon },
];

/** Classes for one segment: the current pick sits raised on the track. */
function segmentClass(pressed: boolean) {
  const base =
    "flex h-7 flex-1 items-center justify-center rounded max-md:h-11";
  return pressed
    ? `${base} bg-surface-raised text-text-fg shadow-sm`
    : `${base} text-text-muted hover:bg-state-hover hover:text-text-fg`;
}

/**
 * The theme switch at the foot of the sidebar and the phone drawer: System,
 * Light or Dark. The pick applies at once and is remembered on this device.
 */
export function ThemeSwitch() {
  const current = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex gap-0.5 rounded-md bg-state-pressed p-0.5"
    >
      {CHOICES.map(({ theme, label, Icon }) => (
        <ThemeChoice
          key={theme}
          theme={theme}
          label={label}
          Icon={Icon}
          pressed={current === theme}
        />
      ))}
    </div>
  );
}

interface ThemeChoiceProps {
  theme: Theme;
  label: string;
  Icon: LucideIcon;
  pressed: boolean;
}

function ThemeChoice({ theme, label, Icon, pressed }: ThemeChoiceProps) {
  function choose() {
    setTheme(theme);
  }

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={segmentClass(pressed)}
      onClick={choose}
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  );
}
