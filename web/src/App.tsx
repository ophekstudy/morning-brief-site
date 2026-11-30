import "./App.css";
import type { Brief } from "./useBriefs";
import { useBriefs } from "./useBriefs";

function getIsraelToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function daysSince(date: string, today: string): number {
  const start = new Date(`${date}T00:00:00Z`);
  const end = new Date(`${today}T00:00:00Z`);
  const diffMs = end.getTime() - start.getTime();
  if (Number.isNaN(diffMs)) return 0;
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

function formatLastUpdated(date: string, today: string): string {
  const days = daysSince(date, today);
  if (days === 1) return "עודכן לאחרונה אתמול";
  if (days === 2) return "עודכן לאחרונה לפני יומיים";
  return `עודכן לאחרונה לפני ${days} ימים`;
}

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

function formatShortDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("he-IL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

function formatComparisonDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("he-IL", {
    day: "numeric",
    month: "long",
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
  }).format(value)}°C`;
}

type RateChange = {
  delta: number | null;
  label: string;
  tone: "up" | "down" | "flat" | "none";
};

function getRateChange(
  current: number | null,
  previous: number | null,
  currentDate: string,
  previousDate?: string,
): RateChange {
  if (current === null || previous === null) {
    return { delta: null, label: "אין נתון להשוואה", tone: "none" };
  }
  const comparisonLabel =
    previousDate && daysSince(previousDate, currentDate) !== 1
      ? `מ-${formatComparisonDate(previousDate)}`
      : "מאתמול";
  const delta = current - previous;
  if (Math.abs(delta) < 0.00005) {
    return { delta: 0, label: `ללא שינוי ${comparisonLabel}`, tone: "flat" };
  }
  const sign = delta > 0 ? "+" : "";
  const label = `${sign}${new Intl.NumberFormat("he-IL", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(delta)} ${comparisonLabel}`;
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

function SourceFailure({ message }: { message: string }) {
  return <p className="source-failure">{message}</p>;
}

function isPartFailed(brief: Brief, part: string): boolean {
  return brief.failed_parts.includes(part);
}

function TodayBrief({
  brief,
  previous,
  isStale,
  today,
}: {
  brief: Brief;
  previous?: Brief;
  isStale: boolean;
  today: string;
}) {
  const dollarChange = getRateChange(
    brief.rates.dollar,
    previous?.rates.dollar ?? null,
    brief.date,
    previous?.date,
  );
  const euroChange = getRateChange(
    brief.rates.euro,
    previous?.rates.euro ?? null,
    brief.date,
    previous?.date,
  );
  const weatherFailed = isPartFailed(brief, "weather");
  const ratesFailed = isPartFailed(brief, "rates");
  const uvFailed = isPartFailed(brief, "uv_release");

  return (
    <article className="brief-card" aria-label={isStale ? "התדריך האחרון" : "תדריך היום"}>
      <header className="brief-header">
        <p className={`brief-kicker${isStale ? " brief-kicker-stale" : ""}`}>
          {isStale ? formatLastUpdated(brief.date, today) : "התדריך היומי"}
        </p>
        <h1>תדריך הבוקר</h1>
        <p className="brief-date">{formatDate(brief.date)}</p>
      </header>

      <section className="section" aria-labelledby="weather-title">
        <div className="section-head">
          <h2 id="weather-title">מזג אוויר</h2>
        </div>
        {weatherFailed && <SourceFailure message="מקור מזג האוויר נכשל היום." />}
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
        {ratesFailed && <SourceFailure message="מקור שערי המטבע נכשל היום." />}
        <div className="rates-grid">
          <RateCard title="דולר" value={brief.rates.dollar} change={dollarChange} />
          <RateCard title="אירו" value={brief.rates.euro} change={euroChange} />
        </div>
      </section>

      <section className="section" aria-labelledby="uv-title">
        <div className="section-head">
          <h2 id="uv-title">גרסת uv</h2>
        </div>
        {uvFailed && <SourceFailure message="מקור גרסת uv נכשל היום." />}
        <div className="uv-card">
          <div className="uv-version">{brief.uv_release.version ?? "—"}</div>
          <div className="uv-date">
            {brief.uv_release.date
              ? `תאריך שחרור: ${formatDate(brief.uv_release.date)}`
              : "תאריך שחרור לא זמין"}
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

function HistoryList({ briefs }: { briefs: Brief[] }) {
  if (briefs.length === 0) return null;

  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title" className="history-title">
        תדריכים קודמים
      </h2>
      <ul className="history-list">
        {briefs.map((brief) => (
          <li key={brief.date} className="history-item">
            <span className="history-date">{formatShortDate(brief.date)}</span>
            {brief.failed_parts.length > 0 && (
              <span className="history-failed">חלק מהמקורות נכשלו</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function App() {
  const { briefs, loading, error } = useBriefs();
  const today = briefs[0];
  const previous = briefs[1];
  const olderBriefs = briefs.slice(1);
  const israelToday = getIsraelToday();
  const isStale = today ? today.date !== israelToday : false;

  return (
    <main className="page">
      <div className="page-bg" aria-hidden="true" />
      <div className="content">
        {loading && <div className="status-card">טוען את התדריך…</div>}
        {!loading && error && (
          <div className="status-card status-error">הקובץ לא נטען. לא ניתן להציג את התדריכים.</div>
        )}
        {!loading && !error && !today && <div className="status-card">אין עדיין תדריכים.</div>}
        {!loading && !error && today && (
          <>
            <TodayBrief brief={today} previous={previous} isStale={isStale} today={israelToday} />
            <HistoryList briefs={olderBriefs} />
          </>
        )}
      </div>
    </main>
  );
}