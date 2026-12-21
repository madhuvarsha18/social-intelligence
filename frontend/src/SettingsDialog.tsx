import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveSettings, type SecretKeyName, type Settings } from "./api";
import { Icon } from "./Icon";

const PROVIDERS: { id: SecretKeyName; name: string; purpose: string; url: string; placeholder: string }[] = [
  { id: "openrouter", name: "OpenRouter", purpose: "AI sentiment, complaints and relevance checks", url: "https://openrouter.ai/keys", placeholder: "sk-or-v1-…" },
  { id: "openhandle", name: "Openhandle", purpose: "Instagram and X collection", url: "https://openhandle.dev", placeholder: "oh_live_…" },
  { id: "monid", name: "Monid", purpose: "Reddit, YouTube and news collection", url: "https://monid.ai", placeholder: "Monid API key" },
];

interface Props { settings: Settings | null; onClose: () => void; onSaved: (settings: Settings) => void }

export function SettingsDialog({ settings, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Record<SecretKeyName, string>>({ openrouter: "", openhandle: "", monid: "" });
  const [removals, setRemovals] = useState<Set<SecretKeyName>>(new Set());
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const changes = PROVIDERS.filter(({ id }) => values[id].trim() || removals.has(id));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!changes.length || isSaving) return;
    setIsSaving(true);
    setError("");
    try {
      const keys = Object.fromEntries(changes.map(({ id }) => [id, values[id].trim() || null]));
      onSaved(await saveSettings({ keys }));
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save settings.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title"
      onClose={onClose} onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <form onSubmit={submit} aria-busy={isSaving}>
        <header>
          <h2 id="settings-title">API key settings</h2>
          <button type="button" className="secondary icon-button" aria-label="Close settings" onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        <p className="muted">Keys are stored securely on the server and used for all new requests. Leave a field empty to keep its current key.</p>

        {PROVIDERS.map(({ id, name, purpose, url, placeholder }) => {
          const status = settings?.keys[id];
          const removing = removals.has(id);
          return (
            <div className="settings-field" key={id}>
              <div className="settings-field-head">
                <label htmlFor={`key-${id}`}>{name}</label>
                <a href={url} target="_blank" rel="noreferrer">Get a key <Icon name="external" /></a>
              </div>
              <span className="muted">{purpose}</span>
              <input id={`key-${id}`} type="password" autoComplete="off" spellCheck={false}
                placeholder={status?.configured && !removing ? `Saved ${status.hint ?? ""} — enter a new key to replace` : placeholder}
                value={values[id]} disabled={isSaving || removing}
                onChange={(event) => setValues({ ...values, [id]: event.target.value })} />
              <div className="settings-status">
                {removing ? <span>Will be removed on save</span>
                  : status?.configured ? <span className="ok">Configured{status.source === "environment" ? " (server environment)" : ""}</span>
                  : <span>Not configured</span>}
                {status?.source === "settings" && (
                  <button type="button" className="link-button" disabled={isSaving}
                    onClick={() => {
                      const next = new Set(removals);
                      if (removing) next.delete(id); else next.add(id);
                      setRemovals(next);
                      setValues({ ...values, [id]: "" });
                    }}>{removing ? "Undo" : "Remove saved key"}</button>
                )}
              </div>
            </div>
          );
        })}

        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <footer>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="primary" disabled={!changes.length || isSaving}>{isSaving ? "Saving…" : "Save keys"}</button>
        </footer>
      </form>
    </dialog>
  );
}
