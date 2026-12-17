/**
 * Lightweight grouped bar chart used by the admin and super-admin dashboards.
 * `keys` is an array of { key, label, className } where className maps to
 * the chart-bar variants (b1/b2/b3).
 */
export default function SeriesChart({ series = [], keys = [] }) {
  if (!series.length || !keys.length) return null
  const max = Math.max(
    1,
    ...series.flatMap((row) => keys.map((key) => Number(row[key.key] || 0))),
  )

  return (
    <div>
      <div className="chart-bars">
        {series.map((row) => (
          <div className="chart-col" key={row.date || row.label}>
            <div className="chart-stack">
              {keys.map((key) => {
                const value = Number(row[key.key] || 0)
                return (
                  <span
                    key={key.key}
                    className={`chart-bar ${key.className || ''}`}
                    style={{ height: `${Math.max(2, (value / max) * 100)}%` }}
                    title={`${key.label} : ${value}`}
                  />
                )
              })}
            </div>
            <span>{row.label}</span>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        {keys.map((key) => (
          <span key={key.key}><i style={{ background: key.legendColor }} />{key.label}</span>
        ))}
      </div>
    </div>
  )
}
