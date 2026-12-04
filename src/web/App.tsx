import { useEffect, useMemo, useState } from 'react';
import {
  diffSnapshots,
  applyRules,
  explainEntries,
  buildRollbackPlan,
  previewPlan,
  applyPlan,
  redactEntry,
  type MachineSnapshot,
  type DriftEntry,
  type DriftExplanation,
  type RollbackPlan,
  type ScoredEntry,
} from '../core/index';

const SEV_ORDER = ['critical', 'high', 'medium', 'low', 'info'];

export default function App() {
  const [machines, setMachines] = useState<MachineSnapshot[]>([]);
  const [aId, setAId] = useState<string>('');
  const [bId, setBId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [applied, setApplied] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/two-machines.json')
      .then((r) => r.json())
      .then((data) => {
        const list = data.machines as MachineSnapshot[];
        setMachines(list);
        if (list[0]) setAId(list[0].machineId);
        if (list[1]) setBId(list[1].machineId);
      })
      .catch((e) => setError(String(e)));
  }, []);

  const machineA = machines.find((m) => m.machineId === aId);
  const machineB = machines.find((m) => m.machineId === bId);

  const result = useMemo(() => {
    if (!machineA || !machineB) return null;
    const raw = diffSnapshots(machineA, machineB);
    const { entries, ignored } = applyRules(raw);
    const explanations = explainEntries(entries);
    const plan = buildRollbackPlan(entries);
    return { entries, ignored, explanations, plan };
  }, [machineA, machineB]);

  const selected: ScoredEntry | undefined = result?.entries.find((e) => e.id === selectedId);
  const selectedExplanation: DriftExplanation | undefined = result?.explanations.find((x) => x.entryId === selectedId);

  const onUpload = (file: File) => {
    file.text().then((text) => {
      try {
        const data = JSON.parse(text);
        const list = Array.isArray(data) ? data : data.machines;
        if (!Array.isArray(list) || list.length < 2) throw new Error('Need at least 2 machines');
        setMachines(list);
        setAId(list[0].machineId);
        setBId(list[1].machineId);
        setError('');
      } catch (e) {
        setError(String(e));
      }
    });
  };

  const doApply = () => {
    if (!result) return;
    const appliedPlan = applyPlan(result.plan);
    setApplied(appliedPlan.appliedAt);
  };

  const sevCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of result?.entries ?? []) counts[e.severity ?? 'info'] = (counts[e.severity ?? 'info'] ?? 0) + 1;
    return counts;
  }, [result]);

  return (
    <div className="app">
      <header>
        <h1>DriftDesk</h1>
        <p className="tagline">Local-first drift desk — compare machines, explain why, roll back.</p>
      </header>

      <section className="picker card">
        <label>
          Reference machine
          <select value={aId} onChange={(e) => setAId(e.target.value)}>
            {machines.map((m) => <option key={m.machineId} value={m.machineId}>{m.label} ({m.machineId})</option>)}
          </select>
        </label>
        <label>
          Target machine
          <select value={bId} onChange={(e) => setBId(e.target.value)}>
            {machines.map((m) => <option key={m.machineId} value={m.machineId}>{m.label} ({m.machineId})</option>)}
          </select>
        </label>
        <label className="upload">
          Load snapshots JSON
          <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
        </label>
        {error && <p className="error">{error}</p>}
      </section>

      {result && (
        <>
          <section className="summary card">
            <div><strong>{result.entries.length}</strong> drift item(s)</div>
            {SEV_ORDER.filter((s) => sevCounts[s]).map((s) => (
              <span key={s} className={`badge sev-${s}`}>{s}: {sevCounts[s]}</span>
            ))}
            {result.ignored.length > 0 && <span className="badge muted">ignored: {result.ignored.length}</span>}
          </section>

          <main className="grid">
            <section className="card list">
              <h2>Drift list</h2>
              {result.entries.length === 0 && <p className="muted">No drift detected.</p>}
              <ul>
                {result.entries.map((e) => {
                  const red = redactEntry(e);
                  return (
                    <li key={e.id} className={selectedId === e.id ? 'selected' : ''} onClick={() => setSelectedId(e.id)}>
                      <span className={`badge sev-${e.severity ?? 'info'}`}>{e.severity ?? 'info'}</span>
                      <span className="cat">{e.category}</span>
                      <span className="key">{e.key}</span>
                      <span className="kind">{e.kind}</span>
                      <span className="vals">{red.valueA ?? '—'} → {red.valueB ?? '—'}</span>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="card why">
              <h2>Why it matters</h2>
              {selected ? (
                <div>
                  <h3>{selected.category}: {selected.key}</h3>
                  <p className="kind">{selected.kind} · {selected.machineA} → {selected.machineB}</p>
                  {selectedExplanation ? (
                    <>
                      <p><strong>Why:</strong> {selectedExplanation.why}</p>
                      <p><strong>Impact:</strong> {selectedExplanation.impact}</p>
                      <p><strong>Likely failure:</strong> {selectedExplanation.likelyFailureMode}</p>
                    </>
                  ) : <p className="muted">No explanation available.</p>}
                </div>
              ) : <p className="muted">Select a drift item to see why it matters.</p>}
            </section>
          </main>

          <section className="card rollback">
            <h2>Rollback plan</h2>
            <p className="summary-line">{result.plan.summary}</p>
            <pre>{previewPlan(result.plan)}</pre>
            <button onClick={doApply} disabled={result.plan.actions.length === 0}>
              Apply rollback plan
            </button>
            {applied && <p className="applied">Applied at {applied}</p>}
          </section>
        </>
      )}
    </div>
  );
}
