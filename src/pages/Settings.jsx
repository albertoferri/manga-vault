import { useEffect, useRef, useState } from 'react';
import {
  exportData, importData, clearAll, getPrefs, setPrefs,
} from '../store/localStore.js';
import { downloadJSON, readFileAsText } from '../utils/helpers.js';
import { initScrollReveal } from '../ui/animations.js';
import { useToast } from '../components/Toast.jsx';
import { SectionHeader } from '../components/States.jsx';

function SettingsCard({ title, subtitle, children }) {
  return (
    <div className="settings-card glass" data-reveal="">
      <h3>{title}</h3>
      <p className="settings-card__subtitle">{subtitle}</p>
      {children}
    </div>
  );
}

function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt.value}
          className={`segmented__btn ${opt.value === value ? 'is-active' : ''}`}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default function Settings() {
  const toast = useToast();
  const rootRef = useRef(null);
  const fileRef = useRef(null);
  const [prefs, setPrefsState] = useState(getPrefs);
  const [importMode, setImportMode] = useState('merge');

  useEffect(() => {
    initScrollReveal(rootRef.current);
  }, []);

  const updatePref = (patch, message) => {
    setPrefsState(setPrefs(patch));
    toast(message);
  };

  const onExport = async () => {
    const data = await exportData();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJSON(data, `manga-vault-backup-${stamp}.json`);
    toast(`Exported ${data.library.length} entries`);
  };

  const onImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await readFileAsText(file));
      const { imported, skipped } = await importData(json, importMode);
      toast(
        `Imported ${imported} entries${skipped ? ` (${skipped} skipped)` : ''} — ${importMode}`,
        'success'
      );
    } catch (err) {
      toast(err.message || 'Import failed: invalid JSON file.', 'error', 5000);
    } finally {
      e.target.value = '';
    }
  };

  const onClear = async () => {
    if (!confirm('Delete your entire library and progress? This cannot be undone.')) return;
    await clearAll();
    toast('All local data deleted', 'success');
  };

  return (
    <section className="page-section settings" ref={rootRef}>
      <SectionHeader title="Settings" subtitle="Preferences and data management" />

      <SettingsCard
        title="Reader preferences"
        subtitle="Defaults applied every time you open a chapter."
      >
        <div className="setting-row">
          <span className="setting-row__label">Reading mode</span>
          <Segmented
            label="Reading mode"
            value={prefs.readerMode}
            options={[{ value: 'scroll', label: 'Scroll' }, { value: 'page', label: 'Page' }]}
            onChange={(v) => updatePref({ readerMode: v }, 'Reading mode saved')}
          />
        </div>
        <div className="setting-row">
          <span className="setting-row__label">Image quality</span>
          <Segmented
            label="Image quality"
            value={prefs.imageQuality}
            options={[{ value: 'data', label: 'Original' }, { value: 'data-saver', label: 'Data saver' }]}
            onChange={(v) => updatePref({ imageQuality: v }, 'Image quality saved')}
          />
        </div>
      </SettingsCard>

      <SettingsCard
        title="Export data"
        subtitle="Your full library, progress and preferences in a single JSON file."
      >
        <button className="btn btn--primary" type="button" onClick={onExport}>
          Download backup (.json)
        </button>
      </SettingsCard>

      <SettingsCard
        title="Import data"
        subtitle="Restore a previous backup. “Merge” keeps the most recent entry per manga; “Overwrite” replaces everything."
      >
        <div className="setting-row">
          <span className="setting-row__label">Mode</span>
          <Segmented
            label="Import mode"
            value={importMode}
            options={[{ value: 'merge', label: 'Merge' }, { value: 'overwrite', label: 'Overwrite' }]}
            onChange={setImportMode}
          />
        </div>
        <button className="btn btn--ghost" type="button" onClick={() => fileRef.current?.click()}>
          Choose .json file…
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={onImportFile}
        />
      </SettingsCard>

      <SettingsCard
        title="Danger zone"
        subtitle="Wipes the IndexedDB library on this device. Export a backup first!"
      >
        <button className="btn btn--danger" type="button" onClick={onClear}>
          Delete all local data
        </button>
      </SettingsCard>
    </section>
  );
}
