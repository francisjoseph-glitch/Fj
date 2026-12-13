import { useState } from 'react';
import { today } from '../lib/dates';
import { EXPORTS } from '../lib/csv';
import { useStore } from '../state/store';

async function deliver(name: string, csv: string): Promise<'shared' | 'downloaded'> {
  const file = new File([csv], name, { type: 'text/csv' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await nav.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** CSV files of your logs, for a spreadsheet or your dietitian. */
export function ExportCard() {
  const { state } = useStore();
  const [msg, setMsg] = useState<string | null>(null);

  async function run(id: (typeof EXPORTS)[number]['id']) {
    const ex = EXPORTS.find((e) => e.id === id)!;
    const name = `${ex.file}-${today()}.csv`;
    const how = await deliver(name, ex.make(state));
    setMsg(how === 'downloaded' ? `Saved ${name}.` : null);
  }

  return (
    <section className="card stack" aria-labelledby="export-title">
      <h2 id="export-title">Export as CSV</h2>
      <p className="small muted">Opens in Excel, Numbers or Google Sheets. Exported files aren’t encrypted, so keep them somewhere private.</p>
      <div className="stack tight">
        {EXPORTS.map((e) => (
          <button key={e.id} className="btn block" onClick={() => run(e.id)}>{e.label}</button>
        ))}
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}
