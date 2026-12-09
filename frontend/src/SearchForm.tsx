import { useState, type FormEvent } from "react";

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
    <form className="search" onSubmit={handleSubmit}>
      <label>
        Brand or hospital name
        <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required />
      </label>
      <label>
        Location (optional)
        <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} />
      </label>
      <button disabled={isLoading || name.trim().length < 2}>{isLoading ? "Working…" : "Analyse"}</button>
    </form>
  );
}
