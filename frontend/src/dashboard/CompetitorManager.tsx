import { useState, type FormEvent } from "react";
import type { Competitors, TrackedHospital } from "../api";
import { formatShare, isWebLink, publicationDate } from "../format";
import { Icon } from "../Icon";
import { PlatformLabel } from "../PlatformLabel";

interface Props {
  brand: string;
  comparison: Competitors;
  isBusy: boolean;
  onAdd: (name: string, location: string) => void;
  onRemove: (competitorId: string) => void;
  onCollect: (competitorId: string) => void;
  onRefresh: () => void;
}

const stateText = {
  operational: "Verified",
  unverified: "Awaiting verification",
  closed: "Closed",
  relocated: "Relocated",
  rebranded: "Rebranded",
};

const sampleText = {
  comparable: "Comparable sample available",
  "no-common-coverage": "No comparable source coverage",
  "no-sample": "No comparison sample",
};

function PeerRow({ hospital, isBusy, onRemove, onCollect }: {
  hospital: TrackedHospital;
  isBusy: boolean;
  onRemove: Props["onRemove"];
  onCollect: Props["onCollect"];
}) {
  const normal = hospital.status === "operational";
  return (
    <li className="hospital-peer">
      <div className="card-head">
        <div>
          <h3>{hospital.name}</h3>
          {hospital.location && <p className="muted">{hospital.location}{hospital.positioning && ` · ${hospital.positioning}`}</p>}
        </div>
        <span className="tag">{hospital.stale ? "Verification due" : stateText[hospital.status]}</span>
      </div>
      {hospital.overlap.length > 0 && <p className="hospital-reason">{hospital.reason}</p>}
      <p className="muted">
        {hospital.verifiedAt ? `Verified ${publicationDate(hospital.verifiedAt)}` : `Added ${publicationDate(hospital.discoveredAt)}`}
        {normal && ` · ${sampleText[hospital.availability]}`}
        {hospital.sampleAt && ` · Collected ${publicationDate(hospital.sampleAt)}`}
      </p>
      {!!hospital.collection?.length && (
        <ul className="collection-status" aria-label={`${hospital.name} source coverage`}>
          {hospital.collection.map(({ platform, isSuccessful, relevancePending }) => (
            <li key={platform} data-status={isSuccessful && !relevancePending ? "complete" : "failed"}>
              <PlatformLabel platform={platform} />
              <span>{!isSuccessful ? "Unavailable" : relevancePending ? "Review pending" : "Collected"}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="card-head hospital-actions">
        <div className="hospital-sources">
          {hospital.sources.filter(isWebLink).map((source, index) => (
            <a className="muted" href={source} key={source} target="_blank" rel="noreferrer">
              {index === 0 ? "Official evidence" : "Supporting source"} <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
        <div className="comparison-actions">
          {normal && !hospital.stale && <button type="button" className="secondary" disabled={isBusy}
            onClick={() => onCollect(hospital.id)}>{hospital.sampleAt ? "Refresh sample" : "Collect sample"}</button>}
          <button type="button" className="text-button" disabled={isBusy} aria-label={`Remove ${hospital.name}`}
            onClick={() => onRemove(hospital.id)}>Remove</button>
        </div>
      </div>
    </li>
  );
}

export function CompetitorManager({ brand, comparison, isBusy, onAdd, onRemove, onCollect, onRefresh }: Props) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const { competitors, discovery, methodology } = comparison;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isBusy || name.trim().length < 2) return;
    onAdd(name.trim(), location.trim());
    setName("");
  }

  return (
    <section className="card competitor-manager">
      <div className="card-head">
        <div><h2>Tracked competitors</h2><p className="muted">Primary organisation · {brand}</p></div>
        <button className="secondary" type="button" disabled={isBusy} onClick={onRefresh}><Icon name="search" /> Refresh competitors</button>
      </div>
      {discovery?.stale && <p className="notice notice-warning hospital-notice" role="status">
        {discovery.status === "unavailable"
          ? `Discovery is unavailable. ${discovery.reason ? `Reason: ${discovery.reason}` : "Previously verified records are retained."}`
          : "Discovery results are due for revalidation."}
      </p>}
      {!!discovery?.verifiedAt && <p className="muted hospital-discovery">Last discovery check · {publicationDate(discovery.verifiedAt)}</p>}
      {competitors.length > 0 ? (
        <ul className="hospital-peers">{competitors.map((hospital) => (
          <PeerRow hospital={hospital} key={hospital.id} isBusy={isBusy} onRemove={onRemove} onCollect={onCollect} />
        ))}</ul>
      ) : <p className="panel-empty">No verified peers are available. Refresh discovery or submit a hospital for verification.</p>}
      <form className="search" onSubmit={handleSubmit}>
        <label>
          <span className="field-label">Comparison organisation</span>
          <input placeholder="Enter an organisation name" value={name} onChange={(event) => setName(event.target.value)}
            minLength={2} maxLength={100} disabled={isBusy} required />
        </label>
        <label>
          <span className="field-label">Location <span className="optional">(optional)</span></span>
          <input placeholder="City or region" value={location} onChange={(event) => setLocation(event.target.value)}
            maxLength={80} disabled={isBusy} />
        </label>
        <button className="primary" type="submit" disabled={isBusy || name.trim().length < 2}>Add competitor</button>
      </form>
      <p className="muted hospital-discovery">
        Comparisons use recent samples from shared sources. Sentiment gaps need {methodology.rules.minLabelled} classified items per hospital and at least {formatShare.format(methodology.rules.minCoverage)} classification coverage.
      </p>
    </section>
  );
}
