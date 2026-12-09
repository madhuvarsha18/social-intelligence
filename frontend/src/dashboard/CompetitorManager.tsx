import { useState, type FormEvent } from "react";
import type { Competitors } from "../api";

interface Props {
  competitors: Competitors["competitors"];
  isBusy: boolean;
  onAdd: (name: string, location: string) => void;
  onRemove: (competitorId: string) => void;
}

export function CompetitorManager({ competitors, isBusy, onAdd, onRemove }: Props) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onAdd(name.trim(), location.trim());
    setName("");
  }

  return (
    <section className="card">
      <h3>Competitors tracked</h3>
      <p className="muted">Suggested automatically from the brand name. Remove any that are wrong or add your own.</p>
      <ul className="chips">
        {competitors.map((competitor) => (
          <li key={competitor.id} className="chip">
            {competitor.name}
            <button disabled={isBusy} aria-label={`Remove ${competitor.name}`} onClick={() => onRemove(competitor.id)}>×</button>
          </li>
        ))}
        {competitors.length === 0 && <li className="muted">None yet. Press Analyse to get suggestions.</li>}
      </ul>
      <form className="search" onSubmit={handleSubmit}>
        <label>
          Add a competitor
          <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required />
        </label>
        <label>
          Location (optional)
          <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} />
        </label>
        <button disabled={isBusy || name.trim().length < 2}>{isBusy ? "Working…" : "Add"}</button>
      </form>
    </section>
  );
}
