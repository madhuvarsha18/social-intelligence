import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";

interface Props {
  isLoading: boolean;
  onSearch: (name: string, location: string) => void;
}

export function SearchForm({ isLoading, onSearch }: Props) {
  const [name, setName] = useState("MGM Healthcare");
  const [location, setLocation] = useState("Chennai");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isLoading || name.trim().length < 2) return;
    onSearch(name.trim(), location.trim());
  }

  return (
    <form className="search" role="search" aria-label="Analyse a healthcare organisation" onSubmit={handleSubmit}>
      <label>
        <span className="field-label">Hospital or healthcare organisation</span>
        <span className="search-field">
          <Icon name="search" />
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter an organisation name"
            disabled={isLoading}
            minLength={2}
            maxLength={100}
            required
          />
        </span>
      </label>
      <label>
        <span className="field-label">Location <span className="optional">(optional)</span></span>
        <span className="search-field">
          <Icon name="location" />
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or region" maxLength={80} disabled={isLoading} />
        </span>
      </label>
      <button className="primary" type="submit" disabled={isLoading || name.trim().length < 2}>
        <Icon name="search" /> {isLoading ? "Analysing…" : "Run analysis"}
      </button>
    </form>
  );
}
