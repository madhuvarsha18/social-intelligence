import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";

interface Props {
  isLoading: boolean;
  onSearch: (name: string, location: string) => void;
}

export function SearchForm({ isLoading, onSearch }: Props) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSearch(name.trim(), location.trim());
  }

  return (
    <form className="search" role="search" aria-label="Analyse an entity" onSubmit={handleSubmit}>
      <label>
        <span className="eyebrow">Entity</span>
        <span className="search-field">
          <Icon name="search" />
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Brand or entity name"
            minLength={2}
            maxLength={100}
            required
          />
        </span>
      </label>
      <label>
        <span className="eyebrow">Location <span className="optional">(optional)</span></span>
        <span className="search-field">
          <Icon name="location" />
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or region" maxLength={80} />
        </span>
      </label>
      <button className="primary" type="submit" disabled={isLoading || name.trim().length < 2}>
        {isLoading ? "Working…" : "Analyse"}
      </button>
    </form>
  );
}
