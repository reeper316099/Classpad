import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { appVersion } from '../components/About.js';
import { Icon } from '../components/Icon.js';
import { ModulesSettings, PrivacySettings } from '../components/PrivacySettings.js';
import { PageHead } from '../components/ui.js';
import { confirmAction } from '../lib/confirm.js';
import { del, get } from '../lib/api.js';
import { ACCENTS } from '../lib/color.js';
import { refreshAll } from '../lib/hooks.js';
import { GROUPS, isDefault, resetGroup, type SettingsGroup } from '../lib/settingsDefaults.js';
import { useUi } from '../lib/store.js';
import type { GradingScheme } from '../lib/types.js';

/** Puts one group of preferences back to how Classpad ships; offers Undo, never touches your data. */
function ResetGroup({ group }: { group: SettingsGroup }) {
  const state = useUi();
  const toast = useUi((s) => s.toast);
  return (
    <button
      className="btn ghost sm"
      disabled={isDefault(group, state)}
      onClick={() => {
        const undo = resetGroup(group);
        toast(`${GROUPS[group].label} reset to defaults`, { actionLabel: 'Undo', onAction: undo });
      }}
    >
      Reset to defaults
    </button>
  );
}

const SECTIONS: [string, string][] = [
  ['appearance', 'Appearance'],
  ['modules', 'Modules'],
  ['privacy', 'Privacy & lock'],
  ['calendar', 'Calendar & time'],
  ['reminders', 'Reminders'],
  ['pomodoro', 'Pomodoro timer'],
  ['grading', 'Grading schemes'],
  ['data', 'Your data'],
  ['about', 'About'],
];

/** One settings section; the id lets the section list on the left jump to it. */
function Sec({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={`set-${id}`} className="set-sec">
      {children}
    </div>
  );
}

export function SettingsPage() {
  const [current, setCurrent] = useState('appearance');
  const ui = useUi();
  const qc = useQueryClient();
  const { data: about } = useQuery({
    queryKey: ['about'],
    queryFn: () => get<{ demoLoaded: boolean; counts: Record<string, number> }>('/about'),
  });
  const { data: schemes = [] } = useQuery({
    queryKey: ['schemes'],
    queryFn: () => get<GradingScheme[]>('/grading-schemes'),
  });
  return (
    <>
      <PageHead title="Settings" />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => (
            <button
              key={id}
              aria-current={current === id ? 'true' : undefined}
              onClick={() => {
                setCurrent(id);
                document.getElementById(`set-${id}`)?.scrollIntoView({ block: 'start' });
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="settings-body">
          <Sec id="appearance">
            <section className="card stack">
              <div className="card-title">
                <h2>Appearance</h2>
                <ResetGroup group="appearance" />
              </div>
              <div className="row">
                <span className="label" style={{ width: 90 }}>
                  Theme
                </span>
                <div className="segmented" role="group" aria-label="Theme">
                  {(['system', 'light', 'dark'] as const).map((t) => (
                    <button
                      key={t}
                      aria-pressed={ui.theme === t}
                      onClick={() => ui.set({ theme: t })}
                    >
                      {t[0]!.toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row">
                <span className="label" style={{ width: 90 }}>
                  Density
                </span>
                <div className="segmented" role="group" aria-label="Density">
                  {(['comfortable', 'compact'] as const).map((t) => (
                    <button
                      key={t}
                      aria-pressed={ui.density === t}
                      onClick={() => ui.set({ density: t })}
                    >
                      {t[0]!.toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row">
                <span className="label" style={{ width: 90 }}>
                  Accent
                </span>
                <div className="swatches">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.hex}
                      className="swatch"
                      style={{ background: a.hex }}
                      aria-label={a.name}
                      aria-pressed={ui.accent === a.hex}
                      onClick={() => ui.set({ accent: a.hex })}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom accent"
                    value={ui.accent}
                    onChange={(e) => ui.set({ accent: e.target.value })}
                  />
                </div>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={ui.hideGrades}
                  onChange={(e) => ui.set({ hideGrades: e.target.checked })}
                />{' '}
                Hide grades (blur numbers for screen sharing)
              </label>
            </section>
          </Sec>
          <Sec id="modules">
            <ModulesSettings />
          </Sec>
          <Sec id="privacy">
            <PrivacySettings />
          </Sec>
          <Sec id="calendar">
            <section className="card stack">
              <div className="card-title">
                <h2>Calendar & time</h2>
                <ResetGroup group="calendar" />
              </div>
              <div className="row">
                <span className="label" style={{ width: 120 }}>
                  Week starts on
                </span>
                <div className="segmented" role="group" aria-label="Week starts on">
                  {(['mon', 'sun'] as const).map((d) => (
                    <button
                      key={d}
                      aria-pressed={ui.weekStart === d}
                      onClick={() => ui.set({ weekStart: d })}
                    >
                      {d === 'mon' ? 'Monday' : 'Sunday'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row">
                <span className="label" style={{ width: 120 }}>
                  Time format
                </span>
                <div className="segmented" role="group" aria-label="Time format">
                  {[true, false].map((h) => (
                    <button
                      key={String(h)}
                      aria-pressed={ui.hour12 === h}
                      onClick={() => ui.set({ hour12: h })}
                    >
                      {h ? '12-hour' : '24-hour'}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </Sec>
          <Sec id="reminders">
            <section className="card stack">
              <div className="card-title">
                <h2>Reminders</h2>
                <ResetGroup group="reminders" />
              </div>
              <p className="muted small">
                Desktop notifications for deadlines and dated tasks, generated on this computer.
                Nothing is sent anywhere.
              </p>
              <div className="row">
                {[
                  [1440, '1 day before'],
                  [60, '1 hour before'],
                  [15, '15 minutes before'],
                ].map(([m, label]) => (
                  <label key={m} className="check">
                    <input
                      type="checkbox"
                      checked={ui.notifyLeads.includes(m as number)}
                      onChange={(e) =>
                        ui.set({
                          notifyLeads: e.target.checked
                            ? [...ui.notifyLeads, m as number]
                            : ui.notifyLeads.filter((x) => x !== m),
                        })
                      }
                    />{' '}
                    {label}
                  </label>
                ))}
              </div>
              <div className="row">
                <span className="muted small">
                  Permission:{' '}
                  {typeof Notification === 'undefined'
                    ? 'not supported here'
                    : Notification.permission}
                </span>
                {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
                  <button
                    className="btn sm"
                    onClick={async () => {
                      await Notification.requestPermission();
                      ui.set({});
                    }}
                  >
                    Allow notifications
                  </button>
                )}
                {typeof Notification !== 'undefined' && Notification.permission === 'granted' && (
                  <button
                    className="btn sm"
                    onClick={() => new Notification('Classpad', { body: 'Reminders are working.' })}
                  >
                    Send a test
                  </button>
                )}
                {ui.notifyLeads.length > 0 &&
                  typeof Notification !== 'undefined' &&
                  Notification.permission !== 'granted' && (
                    <span className="muted small">
                      Without permission you will see in-app messages instead.
                    </span>
                  )}
              </div>
            </section>
          </Sec>
          <Sec id="pomodoro">
            <section className="card stack">
              <div className="card-title">
                <h2>Pomodoro timer</h2>
                <ResetGroup group="pomodoro" />
              </div>
              <div className="form-grid">
                {(
                  [
                    ['focusMin', 'Focus (min)'],
                    ['shortMin', 'Short break (min)'],
                    ['longMin', 'Long break (min)'],
                    ['longEvery', 'Long break every'],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="field">
                    <span className="label">{label}</span>
                    <input
                      className="input num"
                      type="number"
                      min={1}
                      max={k === 'longEvery' ? 12 : 180}
                      value={ui.pomodoro[k]}
                      onChange={(e) => {
                        const n = Math.round(Number(e.target.value));
                        if (n >= 1) ui.set({ pomodoro: { ...ui.pomodoro, [k]: n } });
                      }}
                    />
                  </label>
                ))}
              </div>
            </section>
          </Sec>
          <Sec id="grading">
            <section className="card stack">
              <h2>Grading schemes</h2>
              <p className="muted small">
                Each class picks one. “Assignment weights” matches a weighted-percent system
                normalized over graded work only.
              </p>
              {schemes.map((s) => (
                <div key={s.id} className="row">
                  <b>{s.name}</b>
                  <span className="badge">{s.mode.replace(/_/g, ' ')}</span>
                  <span className="muted small">
                    {s.scale.cutoffs
                      .map((c) => `${c.letter} ≥ ${c.min}`)
                      .slice(0, 4)
                      .join(', ')}
                    …
                  </span>
                </div>
              ))}
            </section>
          </Sec>
          <Sec id="data">
            <section className="card stack">
              <h2>Your data</h2>
              <p className="muted small">
                Stored as readable JSON and Markdown files in your app-data folder. No network, no
                accounts.{' '}
                {about &&
                  `${about.counts.classes} classes · ${about.counts.assignments} assignments · ${about.counts.notes} notes.`}
              </p>
              {window.classpad && (
                <div className="row">
                  <span className="muted small mono" title="Data folder">
                    {window.classpad.dataDir}
                  </span>
                  <button className="btn sm" onClick={() => void window.classpad!.openDataFolder()}>
                    Show in folder
                  </button>
                </div>
              )}
              {about?.demoLoaded && (
                <div className="row">
                  <span>Demo data is loaded.</span>
                  <button
                    className="btn danger sm"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: 'Delete the demo data?',
                        message: 'Your own classes, assignments and notes are not touched.',
                        confirmLabel: 'Delete demo data',
                        destructive: true,
                      });
                      if (!ok) return;
                      await del('/demo');
                      await refreshAll(qc);
                      ui.toast('Demo data deleted');
                    }}
                  >
                    <Icon name="trash" size={14} /> Delete demo data
                  </button>
                </div>
              )}
            </section>
          </Sec>
          <Sec id="about">
            <section className="card stack">
              <h2>About</h2>
              <div className="row">
                <span>
                  Classpad <span className="muted">{appVersion()}</span>
                </span>
                <span className="grow" />
                <button className="btn" onClick={() => ui.setAbout(true)}>
                  About Classpad
                </button>
              </div>
            </section>
          </Sec>
        </div>
      </div>
    </>
  );
}
