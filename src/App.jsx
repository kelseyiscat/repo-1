import { useEffect, useMemo, useState } from 'react';
import { mockSpyData } from './mockSpyData';

const API_URL = 'https://www.pocketportfolio.app/api/tickers/SPY/json';

const ranges = [
  { label: '1M', days: 30 },
  { label: '3M', days: 90 },
  { label: '6M', days: 180 },
  { label: '1Y', days: 365 },
  { label: 'All', days: Infinity },
];

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDate(dateString) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${dateString}T12:00:00Z`));
}

function normalizeData(rows) {
  return rows
    .map((item) => ({
      date: item.date,
      close: Number(item.close),
    }))
    .filter((item) => item.date && Number.isFinite(item.close))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

function filterByRange(rows, days) {
  if (!rows.length || days === Infinity) {
    return rows;
  }

  const lastDate = new Date(`${rows[rows.length - 1].date}T12:00:00Z`);
  const cutoff = new Date(lastDate);
  cutoff.setUTCDate(cutoff.getUTCDate() - days);

  const filtered = rows.filter((item) => new Date(`${item.date}T12:00:00Z`) >= cutoff);
  return filtered.length > 1 ? filtered : rows;
}

function buildChartPath(points, width, height, padding) {
  if (!points.length) {
    return { line: '', area: '', min: 0, max: 0 };
  }

  const closes = points.map((point) => point.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const xSpan = Math.max(1, points.length - 1);
  const ySpan = Math.max(1, max - min);

  const chartPoints = points.map((point, index) => {
    const x = padding + (index / xSpan) * (width - padding * 2);
    const y = height - padding - ((point.close - min) / ySpan) * (height - padding * 2);
    return { x, y };
  });

  const line = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');

  const area = [
    `M ${chartPoints[0].x.toFixed(2)} ${(height - padding).toFixed(2)}`,
    ...chartPoints.map((point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`),
    `L ${chartPoints[chartPoints.length - 1].x.toFixed(2)} ${(height - padding).toFixed(2)}`,
    'Z',
  ].join(' ');

  return { line, area, min, max };
}

function Chart({ data, positive }) {
  const width = 720;
  const height = 280;
  const padding = 18;
  const { line, area, min, max } = buildChartPath(data, width, height, padding);

  return (
    <div className="chart-card">
      <div className="chart-meta">
        <span>{formatDate(data[0].date)}</span>
        <span>Low: {currencyFormatter.format(min)}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="img" aria-label="Trend chart for the selected S&P 500 range">
        <defs>
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={positive ? '#34d399' : '#f97316'} stopOpacity="0.32" />
            <stop offset="100%" stopColor={positive ? '#34d399' : '#f97316'} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#areaGradient)" />
        <path d={line} fill="none" stroke={positive ? '#059669' : '#ea580c'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="chart-meta">
        <span>{formatDate(data[data.length - 1].date)}</span>
        <span>High: {currencyFormatter.format(max)}</span>
      </div>
    </div>
  );
}

function App() {
  const [history, setHistory] = useState([]);
  const [selectedRange, setSelectedRange] = useState('6M');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataSource, setDataSource] = useState('live');
  const [lastLoadedAt, setLastLoadedAt] = useState(null);

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(API_URL, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const payload = await response.json();
      const rows = normalizeData(payload.data ?? []);

      if (rows.length < 2) {
        throw new Error('Not enough data returned from the API.');
      }

      setHistory(rows);
      setDataSource('live');
      setLastLoadedAt(new Date());
    } catch (fetchError) {
      const fallback = normalizeData(mockSpyData);
      setHistory(fallback);
      setDataSource('sample');
      setLastLoadedAt(new Date());
      setError('Live market data was unavailable, so sample data is being shown.');
      console.error(fetchError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const visibleHistory = useMemo(() => {
    const range = ranges.find((item) => item.label === selectedRange) ?? ranges[2];
    return filterByRange(history, range.days);
  }, [history, selectedRange]);

  const summary = useMemo(() => {
    if (visibleHistory.length < 2) {
      return null;
    }

    const start = visibleHistory[0];
    const end = visibleHistory[visibleHistory.length - 1];
    const previous = visibleHistory[visibleHistory.length - 2];
    const totalChange = end.close - start.close;
    const totalChangePercent = totalChange / start.close;
    const dayChange = end.close - previous.close;
    const dayChangePercent = dayChange / previous.close;

    return {
      start,
      end,
      previous,
      totalChange,
      totalChangePercent,
      dayChange,
      dayChangePercent,
      high: Math.max(...visibleHistory.map((item) => item.close)),
      low: Math.min(...visibleHistory.map((item) => item.close)),
    };
  }, [visibleHistory]);

  const positive = (summary?.totalChange ?? 0) >= 0;

  return (
    <main className="page-shell">
      <section className="app-card">
        <div className="eyebrow">Lightweight React app</div>
        <div className="hero-row">
          <div>
            <h1>S&P 500 Trend Tracker</h1>
            <p className="subtitle">
              A simple view of the market trend using the SPY ETF as an easy S&P 500 proxy.
            </p>
          </div>
          <button className="refresh-button" onClick={loadData} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        <div className="status-row">
          <span className={`badge ${dataSource === 'live' ? 'badge-live' : 'badge-sample'}`}>
            {dataSource === 'live' ? 'Live data' : 'Sample data'}
          </span>
          {lastLoadedAt && (
            <span className="muted-text">
              Updated {lastLoadedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
          )}
        </div>

        {error && <div className="notice">{error}</div>}

        <div className="range-row" role="tablist" aria-label="Choose a time range">
          {ranges.map((range) => (
            <button
              key={range.label}
              type="button"
              className={`range-button ${selectedRange === range.label ? 'range-button-active' : ''}`}
              onClick={() => setSelectedRange(range.label)}
            >
              {range.label}
            </button>
          ))}
        </div>

        {summary ? (
          <>
            <section className="summary-grid">
              <article className="summary-card summary-card-primary">
                <span className="summary-label">Latest close</span>
                <strong>{currencyFormatter.format(summary.end.close)}</strong>
                <span className={positive ? 'trend-up' : 'trend-down'}>
                  {positive ? '▲' : '▼'} {currencyFormatter.format(Math.abs(summary.totalChange))} ({percentFormatter.format(Math.abs(summary.totalChangePercent))})
                </span>
              </article>

              <article className="summary-card">
                <span className="summary-label">Day move</span>
                <strong>{currencyFormatter.format(summary.dayChange)}</strong>
                <span className="muted-text">{percentFormatter.format(summary.dayChangePercent)}</span>
              </article>

              <article className="summary-card">
                <span className="summary-label">Range high</span>
                <strong>{currencyFormatter.format(summary.high)}</strong>
                <span className="muted-text">Selected period</span>
              </article>

              <article className="summary-card">
                <span className="summary-label">Range low</span>
                <strong>{currencyFormatter.format(summary.low)}</strong>
                <span className="muted-text">Selected period</span>
              </article>
            </section>

            <Chart data={visibleHistory} positive={positive} />
          </>
        ) : (
          <div className="loading-panel">Loading market trend...</div>
        )}
      </section>
    </main>
  );
}

export default App;
