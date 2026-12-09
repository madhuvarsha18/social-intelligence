import { useState, type FormEvent } from "react";
import type { Competitors } from "../api";

interface Props {
  brand: string;
  competitors: Competitors["competitors"];
  isBusy: boolean;
  onAdd: (name: string, location: string) => void;
  onRemove: (competitorId: string) => void;
}

export function CompetitorManager({ brand, competitors, isBusy, onAdd, onRemove }: Props) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onAdd(name.trim(), location.trim());
    setName("");
  }

  return (
    <section className="card">
      <h3>Tracked competitors</h3>
      <p className="muted">Comparing with {brand}</p>
      <ul className="chips">
        {competitors.map((competitor) => (
          <li key={competitor.id} className="chip">
            {competitor.name}
            <button type="button" disabled={isBusy} aria-label={`Remove ${competitor.name}`} onClick={() => onRemove(competitor.id)}>×</button>
          </li>
        ))}
        {competitors.length === 0 && <li className="muted">No competitors tracked yet.</li>}
      </ul>
      <form className="search" onSubmit={handleSubmit}>
        <label>
          <span className="eyebrow">Add a competitor</span>
          <input placeholder="Competitor name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required />
        </label>
        <label>
          <span className="eyebrow">Location <span className="optional">(optional)</span></span>
          <input placeholder="City or region" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} />
        </label>
        <button className="primary" type="submit" disabled={isBusy || name.trim().length < 2}>{isBusy ? "Working…" : "Add"}</button>
      </form>
    </section>
  );
}
