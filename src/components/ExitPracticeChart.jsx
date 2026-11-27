import { formatExitMetric } from '../utils/exitPractice';

const width = 900;
const height = 270;
const left = 52;
const right = width - 52;
const top = 28;
const bottom = height - 42;
const scoreColor = '#34d399';
const timeColor = '#22d3ee';

function seriesPath(points, key, yForValue) {
  let drawing = false;
  const parts = [];
  for (const point of points) {
    const value = point[key];
    if (value === null) {
      drawing = false;
      continue;
    }
    parts.push(`${drawing ? 'L' : 'M'} ${point.x} ${yForValue(value)}`);
    drawing = true;
  }
  return parts.join(' ');
}

export default function ExitPracticeChart({ entries, average, daily, label }) {
  const lastIndex = entries.length - 1;
  const maxScore = entries.reduce((max, entry) => Math.max(max, entry.score ?? 0), 10);
  const maxTime = entries.reduce((max, entry) => Math.max(max, entry.time ?? 0), 10);
  const scoreY = (value) => bottom - value / maxScore * (bottom - top);
  const timeY = (value) => bottom - value / maxTime * (bottom - top);
  const points = entries.map((entry, index) => ({
    ...entry,
    x: lastIndex > 0 ? left + index / lastIndex * (right - left) : (left + right) / 2,
  }));
  const tickCount = Math.min(6, entries.length);
  const dateTicks = Array.from({ length: tickCount }, (_, index) => Math.round(index * lastIndex / Math.max(1, tickCount - 1)));
  const spansYears = entries[0]?.day.slice(0, 4) !== entries.at(-1)?.day.slice(0, 4);

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-bold text-gray-300">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />{daily ? 'Pontuação média' : 'Pontuação'}</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />{daily ? 'Tempo médio' : 'Tempo em segundos'}</span>
        {average && entries.length > 1 && <span className="text-gray-400">As linhas horizontais indicam as médias do período.</span>}
      </div>
      <div role="region" aria-label={label} tabIndex={0} className="mt-3 overflow-x-auto rounded-2xl border border-white/5 bg-black/20 p-2 focus-visible:outline focus-visible:outline-emerald-300">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto min-w-[580px] w-full" role="img" aria-label={label}>
          {[0, 1, 2, 3, 4].map((tick) => {
            const fraction = tick / 4;
            const y = top + fraction * (bottom - top);
            return <g key={tick}>
              <line x1={left} y1={y} x2={right} y2={y} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 5" />
              <text x={left - 10} y={y + 4} textAnchor="end" fill="#a1a1aa" fontSize="11">{Math.round(maxScore * (1 - fraction))}</text>
              <text x={right + 10} y={y + 4} fill="#a1a1aa" fontSize="11">{Math.round(maxTime * (1 - fraction))}s</text>
            </g>;
          })}
          <text x={left} y="15" fill="#6ee7b7" fontSize="11" fontWeight="bold">PONTOS</text>
          <text x={right} y="15" textAnchor="end" fill="#67e8f9" fontSize="11" fontWeight="bold">TEMPO</text>
          {average?.score != null && entries.length > 1 && <line x1={left} y1={scoreY(average.score)} x2={right} y2={scoreY(average.score)} stroke={scoreColor} strokeDasharray="4 5" opacity="0.55" />}
          {average?.time != null && entries.length > 1 && <line x1={left} y1={timeY(average.time)} x2={right} y2={timeY(average.time)} stroke={timeColor} strokeDasharray="4 5" opacity="0.55" />}
          <path d={seriesPath(points, 'score', scoreY)} fill="none" stroke={scoreColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d={seriesPath(points, 'time', timeY)} fill="none" stroke={timeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) => {
            const name = daily ? `${point.count} ${point.count === 1 ? 'teste' : 'testes'} em ${point.dateLabel}` : `Teste ${index + 1} · ${point.dateLabel}`;
            const details = `${name} · ${formatExitMetric(point.score, 'pts')} · ${formatExitMetric(point.time, 's')}`;
            return <g key={point.id || index}>
              {point.score !== null && <circle cx={point.x} cy={scoreY(point.score)} r="4" fill="#111722" stroke={scoreColor} strokeWidth="2.5"><title>{details}</title></circle>}
              {point.time !== null && <circle cx={point.x} cy={timeY(point.time)} r="4" fill="#111722" stroke={timeColor} strokeWidth="2.5"><title>{details}</title></circle>}
            </g>;
          })}
          {dateTicks.map((index) => {
            const point = points[index];
            const text = !point.day ? 'Sem data' : spansYears ? point.dateLabel.slice(0, 10) : point.dateLabel.slice(0, 5);
            return <text key={index} x={point.x} y={height - 12} textAnchor="middle" fill="#a1a1aa" fontSize="11">{text}</text>;
          })}
        </svg>
      </div>
    </>
  );
}
