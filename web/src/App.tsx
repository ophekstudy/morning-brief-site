import "./App.css";
import type { Brief } from "./useBriefs";
import { useBriefs } from "./useBriefs";

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

function formatNumber(value: number | null, digits = 2): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("he-IL", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatTemperature(value: number | null): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("he-IL", {
    maximumFractionDigits: 1,
  }).format(value)}°`;
}

type RateChange = {
  delta: number | null;
  label: string;
  tone: "up" | "down" | "flat" | "none";
};

function getRateChange(current: number | null, previous: number | null): RateChange {
  if (current === null || previous === null) {
    return { delta: null, label: "אין נתון להשוואה", tone: "none" };
  }
  const delta = current - previous;
  if (Math.abs(delta) < 0.00005) {
    return { delta: 0, label: "ללא שינוי מאתמול", tone: "flat" };
  }
  const sign = delta > 0 ? "+" : "";
  const label = `${sign}${new Intl.NumberFormat("he-IL", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(delta)} מאתמול`;
  return { delta, label, tone: delta > 0 ? "up" : "down" };
}

function RateCard({
  title,
  value,
  change,
}: {
  title: string;
  value: number | null;
  change: RateChange;
}) {
  return (
    <div className="metric-card">
      <div className="metric-title">{title}</div>
      <div className="metric-value">{formatNumber(value, 4)}</div>
      <div className={`metric-change metric-change-${change.tone}`}>{change.label}</div>
    </div>
  );
}

function WeatherItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="weather-item">
      <span className="weather-label">{label}</span>
      <span className="weather-value">{value}</span>
    </div>
  );
}

function TodayBrief({ brief, previous }: { brief: Brief; previous?: Brief }) {
  const dollarChange = getRateChange(brief.rates.dollar, previous?.rates.dollar ?? null);
  const euroChange = getRateChange(brief.rates.euro, previous?.rates.euro ?? null);

  return (
    <article className="brief-card" aria-label="תדריך היום">
      <header className="brief-header">
        <p className="brief-kicker">התדריך היומי</p>
        <h1>תדריך הבוקר</h1>
        <p className="brief-date">{formatDate(brief.date)}</p>
      </header>

      <section className="section" aria-labelledby="weather-title">
        <div className="section-head">
          <h2 id="weather-title">מזג אוויר</h2>
        </div>
        <div className="weather-grid">
          <WeatherItem label="עכשיו" value={formatTemperature(brief.weather.now)} />
          <WeatherItem label="מקסימום" value={formatTemperature(brief.weather.high)} />
          <WeatherItem label="מינימום" value={formatTemperature(brief.weather.low)} />
        </div>
      </section>

      <section className="section" aria-labelledby="rates-title">
        <div className="section-head">
          <h2 id="rates-title">שערי מטבע</h2>
        </div>
        <div className="rates-grid">
          <RateCard title="דולר" value={brief.rates.dollar} change={dollarChange} />
          <RateCard title="אירו" value={brief.rates.euro} change={euroChange} />
        </div>
      </section>

      <section className="section" aria-labelledby="uv-title">
        <div className="section-head">
          <h2 id="uv-title">גרסת uv</h2>
        </div>
        <div className="uv-card">
          <div className="uv-version">{brief.uv_release.version ?? "—"}</div>
          <div className="uv-date">
            {brief.uv_release.date ? `תאריך שחרור: ${formatDate(brief.uv_release.date)}` : "תאריך שחרור לא זמין"}
          </div>
        </div>
      </section>

      {(brief.summary || brief.tip) && (
        <section className="section" aria-labelledby="summary-title">
          <div className="section-head">
            <h2 id="summary-title">סיכום וטיפ</h2>
          </div>
          <div className="notes">
            {brief.summary && (
              <div className="note">
                <div className="note-label">סיכום</div>
                <p>{brief.summary}</p>
              </div>
            )}
            {brief.tip && (
              <div className="note">
                <div className="note-label">טיפ</div>
                <p>{brief.tip}</p>
              </div>
            )}
          </div>
        </section>
      )}
    </article>
  );
}

export default function App() {
  const { briefs, loading, error } = useBriefs();
  const today = briefs[0];
  const previous = briefs[1];

  return (
    <main className="page">
      <div className="page-bg" aria-hidden="true" />
      <div className="content">
        {loading && <div className="status-card">טוען את התדריך…</div>}
        {!loading && error && <div className="status-card status-error">לא ניתן לטעון את התדריך: {error}</div>}
        {!loading && !error && !today && <div className="status-card">אין עדיין תדריכים.</div>}
        {!loading && !error && today && <TodayBrief brief={today} previous={previous} />}
      </div>
    </main>
  );
}
