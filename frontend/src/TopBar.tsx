import { useEffect, useState } from "react";
import { fetchSettings, type Settings } from "./api";
import { Icon } from "./Icon";
import { SettingsDialog } from "./SettingsDialog";

type Theme = "light" | "dark";

function initialTheme(): Theme {
  const saved = localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Top-right controls: light/dark theme toggle and the API key settings dialog. */
export function TopBar() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    fetchSettings().then(setSettings).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load settings."));
  }, []);

  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <div className="top-bar">
      <button type="button" className="secondary round-button" aria-label={label} title={label}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
        <Icon name={theme === "dark" ? "sun" : "moon"} />
      </button>
      <button type="button" className="secondary round-button" aria-label="API key settings" title="API key settings"
        onClick={() => setIsOpen(true)}>
        <Icon name="settings" />
      </button>
      {error && <p className="top-bar-note notice notice-error" role="alert">{error}</p>}
      {isOpen && <SettingsDialog settings={settings} onClose={() => setIsOpen(false)} onSaved={setSettings} />}
    </div>
  );
}
