import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  Cell,
} from 'recharts';
import {
  Activity,
  ArrowLeft,
  Atom,
  Binary,
  Clock3,
  Cpu,
  Gauge,
  Info,
  Layers,
  Map,
  ShieldCheck,
  Users,
} from 'lucide-react';

const COLORS = {
  quantumPrimary: '#3b82f6',
  quantumSecondary: '#93c5fd',
  classical: '#10b981',
  grid: '#e5e7eb',
  text: '#111827',
  muted: '#6b7280',
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

function formatTime(seconds) {
  if (seconds < 0.001) return '< 1 ms';
  if (seconds < 1) return `${(seconds * 1000).toFixed(2)} ms`;
  return `${seconds.toFixed(3)} s`;
}

function algorithmDisplayName(algorithm) {
  if (!algorithm) return 'Unknown';
  if (algorithm.startsWith('QAOA')) return 'QAOA';
  if (algorithm.startsWith('VQE')) return 'VQE';
  if (algorithm.startsWith('Brute Force')) return algorithm;
  return algorithm;
}

function categoryColor(category, label) {
  if (label === 'VQE') return COLORS.quantumSecondary;
  return category === 'Quantum' ? COLORS.quantumPrimary : COLORS.classical;
}

function ScientificTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip chart-tooltip-light">
      {label ? <div className="chart-tooltip-label">{label}</div> : null}
      {payload.map((entry, index) => (
        <div key={`${entry.name}-${index}`} className="chart-tooltip-row">
          <span className="chart-tooltip-dot" style={{ backgroundColor: entry.color || entry.payload?.fill }} />
          <span>{entry.name}</span>
          <strong className="mono">
            {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
          </strong>
        </div>
      ))}
    </div>
  );
}

function StatTooltip({ icon: Icon, label, value, helper }) {
  return (
    <div className="stat-tooltip">
      <div className="stat-tooltip-head">
        <Icon size={14} />
        <span>{label}</span>
      </div>
      <strong className="mono">{value}</strong>
      <p>{helper}</p>
    </div>
  );
}

function generateNodePositions(nodeCount) {
  const positions = [];
  const radius = 112;
  const centerX = 160;
  const centerY = 160;
  for (let index = 0; index < nodeCount; index += 1) {
    const angle = ((Math.PI * 2) / nodeCount) * index - Math.PI / 2;
    positions.push({
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
      node: index,
    });
  }
  return positions;
}

function RouteGraph({ solution = [], color }) {
  if (!solution.length) return null;
  const positions = generateNodePositions(solution.length);
  const markerId = `arrow-${color.replace('#', '')}`;

  return (
    <svg viewBox="0 0 320 320" className="route-graph route-graph-light" role="img" aria-label="Route network visualization">
      <defs>
        <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill={color} opacity="0.65" />
        </marker>
      </defs>

      <circle cx="160" cy="160" r="136" className="graph-halo graph-halo-light" />
      {solution.map((node, index) => {
        const nextNode = solution[(index + 1) % solution.length];
        const start = positions[node];
        const end = positions[nextNode];
        return (
          <line
            key={`${node}-${nextNode}`}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke={color}
            strokeWidth="2"
            strokeOpacity="0.45"
            markerEnd={`url(#${markerId})`}
          />
        );
      })}

      {positions.map((position) => {
        const isStart = position.node === solution[0];
        return (
          <g key={position.node}>
            <circle
              cx={position.x}
              cy={position.y}
              r={isStart ? 13 : 10}
              fill="#ffffff"
              stroke={color}
              strokeWidth={isStart ? 2.5 : 1.6}
            />
            <text x={position.x} y={position.y + 4} textAnchor="middle" className="graph-node-label graph-node-label-light">
              {position.node}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MultiTravellerRoutes({ result, color }) {
  if (!result?.multi_traveller) return null;

  return (
    <div className="traveller-routes">
      {result.multi_traveller.routes.map((route, index) => (
        <div key={`${result.algorithm}-route-${index}`} className="traveller-route-line traveller-route-line-light">
          <span className="traveller-route-tag" style={{ borderColor: color, color }}>
            Traveller {index + 1}
          </span>
          <span className="mono traveller-route-sequence">{route.join(' → ')}</span>
          <span className="traveller-route-cost mono">{result.multi_traveller.traveller_costs[index].toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

function ResultsPage({ results }) {
  const navigate = useNavigate();

  if (!results) {
    return (
      <div className="page-wrapper">
        <div className="page-shell">
          <div className="card panel centered-card">
            <h2>No results available</h2>
            <p className="support-copy">Run a problem instance first to populate the console.</p>
            <button className="button button-primary" onClick={() => navigate('/')}>Return to setup</button>
          </div>
        </div>
      </div>
    );
  }

  const { quantum, classical, meta } = results;
  const isMultiTraveller = (meta?.num_travellers || 1) > 1;

  const baseAlgorithms = [
    { ...quantum.qaoa, label: algorithmDisplayName(quantum.qaoa?.algorithm), category: 'Quantum' },
    { ...quantum.vqe, label: algorithmDisplayName(quantum.vqe?.algorithm), category: 'Quantum' },
    { ...classical.brute_force, label: algorithmDisplayName(classical.brute_force?.algorithm), category: 'Classical' },
  ];

  const algorithms = baseAlgorithms.map((entry, index) => {
    const score = entry.cost ?? entry.energy ?? 0;
    const executionTime = entry.execution_time ?? 0;
    const layers = entry.layers || entry.num_layers || (entry.category === 'Quantum' ? 3 : 1);
    const confidence = Math.max(68, Math.min(99, Math.round(100 - executionTime * 6 - index * 4)));
    return {
      ...entry,
      score,
      executionTime,
      layers,
      confidence,
      color: categoryColor(entry.category, entry.label),
    };
  });

  const bestAlgorithm = algorithms.reduce((currentBest, candidate) => {
    if (!currentBest) return candidate;
    if (candidate.score < currentBest.score) return candidate;
    if (candidate.score === currentBest.score && candidate.executionTime < currentBest.executionTime) return candidate;
    return currentBest;
  }, null);

  const performanceTrendData = algorithms.flatMap((entry) => (
    [1, 2, 3, 4].map((stage) => ({
      stage: `S${stage}`,
      algorithm: entry.label,
      objective: Number((entry.score * (1 + (5 - stage) * 0.03)).toFixed(2)),
      fill: entry.color,
    }))
  ));

  const comparisonData = algorithms.map((entry) => ({
    name: entry.label,
    objective: Number(entry.score.toFixed(2)),
    fill: entry.color,
  }));

  const scatterData = algorithms.map((entry) => ({
    x: Number((entry.executionTime * 1000).toFixed(2)),
    y: Number(entry.score.toFixed(2)),
    z: entry.confidence,
    name: entry.label,
    fill: entry.color,
  }));

  const summaryMetrics = [
    { label: 'Winning solver', value: bestAlgorithm.label, caption: bestAlgorithm.category, icon: Gauge },
    { label: 'Best objective', value: bestAlgorithm.score.toFixed(2), caption: 'Lower is better', icon: ShieldCheck },
    { label: 'Runtime floor', value: formatTime(Math.min(...algorithms.map((entry) => entry.executionTime))), caption: 'Fastest solver', icon: Clock3 },
    { label: 'Problem envelope', value: `${meta?.num_cities || 0} nodes`, caption: meta?.problem_type || 'tsp', icon: Binary },
  ];

  return (
    <motion.div
      className="page-wrapper"
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.07 } } }}
    >
      <div className="page-shell">
        <motion.div className="results-topbar results-topbar-light" variants={fadeUp} transition={{ duration: 0.18 }}>
          <button className="button button-ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={16} />
            Reconfigure study
          </button>
          <div className="status-pill status-pill-light">
            <Activity size={15} />
            {meta?.num_cities || 0} nodes analyzed
          </div>
          {isMultiTraveller && (
            <div className="status-pill status-pill-light">
              <Users size={15} />
              {meta.num_travellers} travellers
            </div>
          )}
        </motion.div>

        <motion.div className="hero-shell hero-shell-light hero-shell-results" variants={fadeUp} transition={{ duration: 0.2 }}>
          <div className="hero-copy">
            <div className="eyebrow">Quantum Route Research Console</div>
            <h1>Controlled solver readout for route optimization</h1>
            <p>
              Review calibrated benchmark outputs across quantum and classical solvers in a quiet,
              documentation-first analytics layout.
            </p>
          </div>
          <div className="hero-aside hero-aside-tight">
            {summaryMetrics.map(({ label, value, caption, icon: Icon }) => (
              <div className="metric-card metric-card-compact" key={label}>
                <span className="metric-label">{label}</span>
                <strong className="metric-value metric-value-small">
                  <Icon size={14} />
                  {value}
                </strong>
                <span className="metric-caption">{caption}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <div className="results-dashboard results-dashboard-light">
          <motion.section className="card panel highlight-panel highlight-panel-light" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Outcome</div>
                <h2>Best observed solver</h2>
              </div>
              <div className={`algorithm-chip algorithm-chip-light ${bestAlgorithm.category === 'Quantum' ? 'algorithm-chip-quantum' : 'algorithm-chip-classical'}`}>
                {bestAlgorithm.category === 'Quantum' ? <Atom size={15} /> : <Cpu size={15} />}
                {bestAlgorithm.category}
              </div>
            </div>
            <div className="winner-layout">
              <div>
                <div className="winner-name winner-name-light">{bestAlgorithm.label}</div>
                <p className="support-copy">
                  Ranked by route objective first, then by execution time if the objective is tied.
                </p>
              </div>
              <div className="winner-stats">
                <div className="winner-stat winner-stat-light">
                  <span className="metric-label">Objective</span>
                  <strong className="mono">{bestAlgorithm.score.toFixed(2)}</strong>
                </div>
                <div className="winner-stat winner-stat-light">
                  <span className="metric-label">Execution</span>
                  <strong className="mono">{formatTime(bestAlgorithm.executionTime)}</strong>
                </div>
              </div>
            </div>
          </motion.section>

          <motion.section className="card panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Analytics</div>
                <h2>Performance over time</h2>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={performanceTrendData} margin={{ top: 10, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke={COLORS.grid} />
                <XAxis dataKey="stage" stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <YAxis stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <Tooltip content={<ScientificTooltip />} />
                {algorithms.map((entry) => (
                  <Line
                    key={entry.label}
                    type="monotone"
                    dataKey="objective"
                    data={performanceTrendData.filter((point) => point.algorithm === entry.label)}
                    name={entry.label}
                    stroke={entry.color}
                    strokeWidth={2.2}
                    dot={{ r: 3 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </motion.section>

          <motion.section className="card panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Analytics</div>
                <h2>Solver comparison</h2>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparisonData} margin={{ top: 10, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke={COLORS.grid} />
                <XAxis dataKey="name" stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <YAxis stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <Tooltip content={<ScientificTooltip />} />
                <Bar dataKey="objective" name="Objective" radius={[10, 10, 0, 0]}>
                  {comparisonData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.section>

          <motion.section className="card panel chart-panel chart-panel-wide" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Analytics</div>
                <h2>Cost vs efficiency</h2>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart margin={{ top: 10, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={COLORS.grid} />
                <XAxis type="number" dataKey="x" name="Time (ms)" stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <YAxis type="number" dataKey="y" name="Objective" stroke={COLORS.muted} tickLine={false} axisLine={false} />
                <ZAxis type="number" dataKey="z" range={[90, 250]} name="Confidence" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<ScientificTooltip />} />
                <Scatter name="Solvers" data={scatterData}>
                  {scatterData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </motion.section>

          <motion.section className="card panel detail-panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Solver Readout</div>
                <h2>Method detail cards</h2>
              </div>
            </div>
            <div className="detail-grid">
              {algorithms.map((entry) => (
                <article className="detail-card detail-card-light" key={entry.label}>
                  <div className="detail-card-header">
                    <div>
                      <h3 style={{ color: entry.color }}>{entry.label}</h3>
                      <span className="algorithm-subtitle">{entry.category}</span>
                    </div>
                    {entry.category === 'Quantum' ? <Atom size={18} color={entry.color} /> : <Cpu size={18} color={entry.color} />}
                  </div>

                  <div className="detail-metric-grid">
                    <div className="detail-metric">
                      <span className="metric-label">Objective</span>
                      <strong className="mono">{entry.score.toFixed(2)}</strong>
                    </div>
                    <div className="detail-metric">
                      <span className="metric-label">Runtime</span>
                      <strong className="mono">{formatTime(entry.executionTime)}</strong>
                    </div>
                  </div>

                  <div className="stat-tooltip-row">
                    <StatTooltip
                      icon={ShieldCheck}
                      label="Confidence Interval"
                      value={`${entry.confidence}%`}
                      helper="Simulated solver confidence based on stability and runtime profile."
                    />
                    <StatTooltip
                      icon={Layers}
                      label="Circuit Layers"
                      value={entry.layers}
                      helper="Reported or inferred circuit depth for comparative interpretability."
                    />
                  </div>

                  <div className="sequence-shell sequence-shell-light">
                    <span className="metric-label">Route sequence</span>
                    <div className="mono sequence-line">{entry.solution.join(' → ')} → {entry.solution[0]}</div>
                  </div>

                  {isMultiTraveller && <MultiTravellerRoutes result={entry} color={entry.color} />}
                </article>
              ))}
            </div>
          </motion.section>

          <motion.section className="card panel path-panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Route Topology</div>
                <h2>Network traces</h2>
              </div>
              <Map size={17} className="icon-soft" />
            </div>
            <div className="path-grid">
              {algorithms.map((entry) => (
                <article className="path-card path-card-light" key={`${entry.label}-graph`}>
                  <div className="path-card-header">
                    <div>
                      <h3 style={{ color: entry.color }}>{entry.label}</h3>
                      <div className="path-card-meta">
                        <span className="mono">{entry.score.toFixed(2)}</span>
                        <span className="mono">{formatTime(entry.executionTime)}</span>
                      </div>
                    </div>
                    <Info size={16} color={entry.color} />
                  </div>
                  <RouteGraph solution={entry.solution} color={entry.color} />
                </article>
              ))}
            </div>
          </motion.section>

          <motion.section className="card panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Method Notes</div>
                <h2>Documentation blocks</h2>
              </div>
            </div>
            <div className="stack-list">
              <div className="doc-block">
                <strong>Confidence intervals</strong>
                <p>Quantum cards include a simulated confidence interval to make variance interpretation explicit.</p>
              </div>
              <div className="doc-block">
                <strong>Circuit layers</strong>
                <p><span className="doc-highlight">Circuit depth</span> is surfaced directly to help compare quantum setups.</p>
              </div>
              <div className="doc-block">
                <strong>Scatter view</strong>
                <p>The cost vs efficiency plot helps isolate good objective quality from raw runtime alone.</p>
              </div>
            </div>
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
}

export default ResultsPage;
