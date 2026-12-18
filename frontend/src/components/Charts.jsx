export function StatusDonutChart({ metrics }) {
  const segments = [
    { label: 'On Time', value: metrics?.on_time_flights || 0, color: '#22c55e' },
    { label: 'Delayed', value: metrics?.delayed_flights || 0, color: '#f59e0b' },
    { label: 'Cancelled', value: metrics?.cancelled_flights || 0, color: '#ef4444' },
    { label: 'Diverted', value: metrics?.diverted_flights || 0, color: '#06b6d4' },
  ];
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="card">
      <h3 style={{ margin: '0 0 14px', fontSize: '16px' }}>Flight Status Breakdown</h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
        <svg width="144" height="144" viewBox="0 0 144 144">
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="var(--border-color)"
            strokeWidth="18"
          />
          {segments.map((seg) => {
            const dash = (seg.value / total) * circumference;
            const offset = -cumulativeOffset;
            cumulativeOffset += dash;
            if (!seg.value) return null;
            return (
              <circle
                key={seg.label}
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                transform="rotate(-90 72 72)"
              />
            );
          })}
          <text
            x="72"
            y="68"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="22"
            fontWeight="800"
          >
            {metrics?.total_flights || 0}
          </text>
          <text
            x="72"
            y="86"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontWeight="600"
          >
            FLIGHTS
          </text>
        </svg>

        <div style={{ flex: 1, minWidth: '160px', display: 'grid', gap: '8px' }}>
          {segments.map((seg) => (
            <div
              key={seg.label}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    background: seg.color,
                  }}
                />
                {seg.label}
              </span>
              <strong>{seg.value}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AirportTrafficBars({ flights = [], gates = [] }) {
  const hubs = ['HYD', 'BOM', 'VTZ'];
  const stats = hubs.map((code) => {
    const hubFlights = flights.filter(
      (f) => f.origin_code === code || f.destination_code === code || f.diverted_to === code
    );
    const disrupted = hubFlights.filter((f) => f.status !== 'on_time').length;
    const hubGates = gates.filter((g) => g.airport_code === code);
    const available = hubGates.filter((g) => g.status === 'available').length;
    return {
      code,
      total: hubFlights.length,
      disrupted,
      gatesText: `${available}/${hubGates.length} gates free`,
    };
  });

  const maxFlights = Math.max(...stats.map((s) => s.total), 1);

  return (
    <div className="card">
      <h3 style={{ margin: '0 0 14px', fontSize: '16px' }}>Hub Load &amp; Gate Availability</h3>
      <div style={{ display: 'grid', gap: '14px' }}>
        {stats.map((hub) => {
          const widthPct = Math.round((hub.total / maxFlights) * 100);
          return (
            <div key={hub.code}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  marginBottom: '5px',
                }}
              >
                <strong>
                  {hub.code} — {hub.total} flights ({hub.disrupted} disrupted)
                </strong>
                <span style={{ color: 'var(--text-muted)' }}>{hub.gatesText}</span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${widthPct}%`,
                    background:
                      hub.disrupted > 1
                        ? 'linear-gradient(90deg, #06b6d4, #f59e0b)'
                        : 'linear-gradient(90deg, #0891b2, #22d3ee)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
