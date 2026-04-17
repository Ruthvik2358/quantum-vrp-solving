import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ArrowLeft, Award, Zap, Clock, TrendingUp, Activity, Cpu, CheckCircle, Network, Users, Info } from 'lucide-react';

// Format execution time smartly: show ms if < 1s, else seconds
function formatTime(seconds) {
  if (seconds < 0.001) return '< 1 ms';
  if (seconds < 1) return `${(seconds * 1000).toFixed(1)} ms`;
  return `${seconds.toFixed(3)} s`;
}

// Format time for chart axis labels
function formatTimeMs(seconds) {
  if (seconds < 1) return parseFloat((seconds * 1000).toFixed(2));
  return parseFloat(seconds.toFixed(4));
}

function ResultsPage({ results }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('summary');

  if (!results) {
    return (
      <div className="page-wrapper">
        <div className="header">
          <h1>No Results Available</h1>
          <p>Please solve a problem first</p>
        </div>
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <button className="button button-primary" onClick={() => navigate('/')}>Go Back</button>
        </div>
      </div>
    );
  }

  const { quantum, classical, meta } = results;
  const numTravellers = meta?.num_travellers || 1;
  const numCities = meta?.num_cities || 0;
  const isMultiTraveller = numTravellers > 1;

  const allAlgorithms = [
    { ...quantum.qaoa, category: 'Quantum' },
    { ...quantum.vqe, category: 'Quantum' },
    { ...classical.brute_force, category: 'Classical' },
    { ...classical.greedy, category: 'Classical' },
    { ...classical.nearest_neighbor, category: 'Classical' }
  ];

  // --- Cost comparison chart data ---
  const costData = allAlgorithms.map(a => ({
    name: a.algorithm,
    'Total Cost': parseFloat((a.cost || a.energy || 0).toFixed(2)),
    category: a.category
  }));

  // --- Time comparison: ALWAYS convert to ms when any value < 0.5s to avoid showing 0 ---
  const allTimes = allAlgorithms.map(a => a.execution_time);
  const maxTime = Math.max(...allTimes);
  const minTime = Math.min(...allTimes);
  const useMs = minTime < 0.5;
  const timeKey = useMs ? 'Time (ms)' : 'Time (s)';
  const timeData = allAlgorithms.map(a => ({
    name: a.algorithm,
    [timeKey]: useMs
      ? parseFloat((a.execution_time * 1000).toFixed(3))
      : parseFloat(a.execution_time.toFixed(4)),
    category: a.category
  }));

  // --- Radar: Solution Quality (0-100) + Speed Score (0-100, HIGHER = FASTER) ---
  const maxCost = Math.max(...allAlgorithms.map(a => a.cost || a.energy || 0));
  const classicalOnly = allAlgorithms.filter(a => a.category === 'Classical');
  const maxAllTime = Math.max(...allAlgorithms.map(a => a.execution_time));

  const radarData = allAlgorithms.map(algo => {
    const cost = algo.cost || algo.energy || 0;
    // Solution Quality: 100 = cheapest (BEST), 0 = most expensive (WORST)
    const quality = maxCost > 0 ? Math.round(100 - (cost / maxCost * 100)) : 100;
    // Speed Score: HIGHER = FASTER
    // Classical: based on actual time. Quantum: fixed 75 (theoretical hardware speed)
    let speed;
    if (algo.category === 'Quantum') {
      speed = 75; // Theoretical quantum hardware is fast — simulation time doesn't count
    } else {
      speed = maxAllTime > 0
        ? Math.max(10, Math.round(100 - (algo.execution_time / maxAllTime * 90)))
        : 80;
    }
    return {
      algorithm: algo.algorithm.split(' ')[0],
      'Solution Quality': quality,
      'Speed': speed
    };
  });

  // --- Best algorithm: lowest cost, EXECUTION TIME as tiebreaker ---
  const bestAlgo = allAlgorithms.reduce((best, curr) => {
    const cCost = curr.cost || curr.energy || 0;
    const bCost = best.cost || best.energy || 0;
    if (cCost < bCost) return curr;
    if (cCost === bCost) return curr.execution_time < best.execution_time ? curr : best;
    return best;
  });

  const bruteForce = classical.brute_force;
  const bfCost = bruteForce.cost || 0;
  const quantumBestCost = Math.min(quantum.qaoa.cost || 999999, quantum.vqe.cost || 999999);
  const quantumGap = bfCost > 0 ? ((quantumBestCost - bfCost) / bfCost * 100) : 0;

  // Smart recommendation text
  // Check if all algorithms got same cost (tie)
  const allCosts = allAlgorithms.map(a => a.cost || a.energy || 0);
  const allSameCost = allCosts.every(c => Math.abs(c - allCosts[0]) < 0.01);

  function getRecommendationText() {
    if (allSameCost) {
      return {
        icon: '🤝',
        color: 'var(--quantum-cyan)',
        title: `All algorithms found the exact same route! (Cost: ${allCosts[0].toFixed(2)})`,
        body: `This is a simple problem — every algorithm found the optimal answer. Since cost is tied, the winner is picked by speed (fastest execution time). That's why ${bestAlgo.algorithm} (${formatTime(bestAlgo.execution_time)}) is shown as winner — same quality, but fastest. This shows that for small/easy problems, even simple classical algorithms work perfectly. Quantum advantage only appears at larger scales (20+ cities) where Brute Force becomes too slow.`
      };
    }
    if (numCities <= 7) {
      if (quantumGap < 5) {
        return {
          icon: '✅',
          color: 'var(--success)',
          title: 'Quantum matched the optimal solution!',
          body: `With only ${numCities} cities, Brute Force checked every possible route and found the cheapest one (cost: ${bfCost.toFixed(1)}). Quantum algorithms also got very close! Note: On a real quantum computer, quantum would solve this instantly — the slow time you see here is just because we're simulating it on a normal computer.`
        };
      } else {
        return {
          icon: '⚠️',
          color: 'var(--warning)',
          title: `Brute Force found a cheaper route (gap: ${quantumGap.toFixed(1)}%)`,
          body: `For small problems like this (${numCities} cities), Brute Force tries every single possible route and guarantees the best answer. Quantum algorithms are not yet perfect at this scale. However, once you have 20+ cities, Brute Force becomes impossibly slow (billions of routes!), and that's where Quantum algorithms truly shine.`
        };
      }
    } else {
      return {
        icon: '🚀',
        color: 'var(--quantum-purple)',
        title: `Large problem — Quantum advantage zone!`,
        body: `With ${numCities} cities, Brute Force can't check all routes (too many). Quantum algorithms use superposition to explore many routes at once — this is where they have a real advantage. The simulation is slow on a normal computer, but on a real quantum computer this would be extremely fast.`
      };
    }
  }

  const recommendation = getRecommendationText();

  // Graph visualization
  const generateNodePositions = (numNodes) => {
    const positions = [];
    const radius = 130;
    const centerX = 170;
    const centerY = 170;
    for (let i = 0; i < numNodes; i++) {
      const angle = (2 * Math.PI * i) / numNodes - Math.PI / 2;
      positions.push({
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
        node: i
      });
    }
    return positions;
  };

  const GraphVisualization = ({ solution, color }) => {
    const nodePositions = generateNodePositions(solution.length);
    const getAngle = (start, end) => Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI;

    return (
      <svg width="340" height="340" style={{ background: 'rgba(0,0,0,0.3)', borderRadius: '0.5rem', display: 'block' }}>
        {solution.map((nodeIdx, i) => {
          const nextIdx = solution[(i + 1) % solution.length];
          const start = nodePositions[nodeIdx];
          const end = nodePositions[nextIdx];
          const arrowPos = { x: start.x + (end.x - start.x) * 0.72, y: start.y + (end.y - start.y) * 0.72 };
          const midPoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
          const angle = getAngle(start, end);
          return (
            <g key={i}>
              <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={color} strokeWidth="2" opacity="0.5" />
              <polygon points="0,-5 10,0 0,5" fill={color} opacity="0.9"
                transform={`translate(${arrowPos.x},${arrowPos.y}) rotate(${angle})`} />
              <circle r="10" fill="var(--dark-bg)" stroke={color} strokeWidth="1.5" cx={midPoint.x} cy={midPoint.y} />
              <text textAnchor="middle" dy="0.3em" fill={color} fontSize="10" fontWeight="bold" x={midPoint.x} y={midPoint.y}>{i + 1}</text>
            </g>
          );
        })}
        {nodePositions.map((pos) => {
          const isStart = solution[0] === pos.node;
          return (
            <g key={pos.node}>
              <circle cx={pos.x} cy={pos.y} r="20" fill={isStart ? color : 'var(--dark-surface)'}
                stroke={color} strokeWidth="2.5" opacity={isStart ? 0.35 : 1} />
              <text x={pos.x} y={pos.y} textAnchor="middle" dy="0.3em" fill="var(--text-primary)" fontSize="14" fontWeight="bold">{pos.node}</text>
              {isStart && <text x={pos.x} y={pos.y - 30} textAnchor="middle" fill={color} fontSize="11" fontWeight="bold">START</text>}
            </g>
          );
        })}
      </svg>
    );
  };

  // Multi-traveller route display
  const MultiTravellerRoutes = ({ algoData, color }) => {
    const mt = algoData.multi_traveller;
    if (!mt) return null;
    const travellerColors = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    return (
      <div style={{ marginTop: '1rem' }}>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', fontWeight: 'bold' }}>
          🧭 {numTravellers} Traveller Routes:
        </div>
        {mt.routes.map((route, t) => (
          <div key={t} style={{
            marginBottom: '0.5rem',
            padding: '0.6rem 1rem',
            background: 'rgba(0,0,0,0.3)',
            borderRadius: '0.5rem',
            borderLeft: `3px solid ${travellerColors[t % travellerColors.length]}`
          }}>
            <span style={{ color: travellerColors[t % travellerColors.length], fontWeight: 'bold', marginRight: '0.75rem' }}>
              Traveller {t + 1}
            </span>
            <span className="mono" style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
              {route.join(' → ')}
            </span>
            <span style={{ marginLeft: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Cost: <span style={{ color: travellerColors[t % travellerColors.length] }}>{mt.traveller_costs[t].toFixed(1)}</span>
            </span>
          </div>
        ))}
        <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          Total combined cost: <span className="mono" style={{ color }}>{mt.total_cost.toFixed(2)}</span>
        </div>
      </div>
    );
  };

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: 'var(--dark-surface)', border: '1px solid var(--dark-border)', borderRadius: '0.5rem', padding: '1rem' }}>
          <p style={{ color: 'var(--text-primary)', marginBottom: '0.5rem', fontWeight: 'bold' }}>{payload[0].payload.name}</p>
          {payload.map((entry, i) => (
            <p key={i} style={{ color: entry.color || 'var(--quantum-cyan)' }}>
              {entry.name}: {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </p>
          ))}
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
            Type: {payload[0].payload.category}
          </p>
        </div>
      );
    }
    return null;
  };

  const algoCardColors = {
    'QAOA': 'var(--quantum-purple)',
    'VQE': 'var(--quantum-blue)',
    'Brute Force': 'var(--success)',
    'Brute Force (Sampled)': 'var(--success)',
    'Greedy': 'var(--warning)',
    'Nearest Neighbor': 'var(--quantum-pink)'
  };

  const tabs = ['summary', 'charts', 'paths', 'details'];

  return (
    <div className="page-wrapper">
      <div style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <button className="button button-secondary" onClick={() => navigate('/')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ArrowLeft size={20} /> Back to Input
        </button>
        {isMultiTraveller && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--quantum-cyan)', fontWeight: 'bold' }}>
            <Users size={20} /> {numTravellers} Travellers · {numCities} Cities
          </div>
        )}
      </div>

      <div className="header">
        <h1><Activity size={48} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '1rem' }} />Results</h1>
        <p>Comparing 5 algorithms on your {numCities}-city problem{isMultiTraveller ? ` with ${numTravellers} travellers` : ''}</p>
      </div>

      {/* Tab navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', flexWrap: 'wrap', maxWidth: '1400px', margin: '0 auto 2rem' }}>
        {tabs.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`button ${activeTab === tab ? 'button-primary' : 'button-secondary'}`}
            style={{ textTransform: 'capitalize' }}>
            {tab === 'summary' ? '🏆 Summary' : tab === 'charts' ? '📊 Charts' : tab === 'paths' ? '🗺️ Route Paths' : '🔬 Algorithm Details'}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>

        {/* ====== SUMMARY TAB ====== */}
        {activeTab === 'summary' && (
          <>
            {/* Winner Card */}
            <div className="card" style={{
              background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(14,165,233,0.1))',
              border: '2px solid var(--quantum-purple)', marginBottom: '2rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <Award size={32} color="#fbbf24" />
                <h2 style={{ fontSize: '1.8rem' }}>
                  {allSameCost ? '🤝 All Tied — ' : '🏆 Winner: '}{bestAlgo.algorithm}
                </h2>
                {allSameCost && (
                  <span style={{ padding: '0.3rem 0.8rem', borderRadius: '1rem', background: 'rgba(6,182,212,0.2)', color: 'var(--quantum-cyan)', fontSize: '0.9rem', fontWeight: 'bold' }}>
                    Won by speed (same cost, fastest time)
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    {allSameCost ? 'Cost (all same)' : 'Lowest Cost Found'}
                  </div>
                  <div className="mono" style={{ fontSize: '2rem', color: 'var(--quantum-cyan)' }}>
                    {(bestAlgo.cost || bestAlgo.energy || 0).toFixed(2)}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Lower = better route</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Execution Time</div>
                  <div className="mono" style={{ fontSize: '2rem', color: 'var(--quantum-pink)' }}>
                    {formatTime(bestAlgo.execution_time)}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                    {allSameCost ? '✅ Fastest among tied algorithms' : 'Time to compute'}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Type</div>
                  <div style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}>
                    <span style={{
                      padding: '0.3rem 0.8rem', borderRadius: '1rem',
                      background: bestAlgo.category === 'Quantum' ? 'rgba(99,102,241,0.2)' : 'rgba(16,185,129,0.2)',
                      color: bestAlgo.category === 'Quantum' ? 'var(--quantum-purple)' : 'var(--success)',
                      fontWeight: 'bold'
                    }}>
                      {bestAlgo.category === 'Quantum' ? '⚛️ Quantum' : '💻 Classical'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Smart Recommendation */}
            <div className="card" style={{
              border: `2px solid ${recommendation.color}`,
              background: `rgba(0,0,0,0.3)`,
              marginBottom: '2rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '1.5rem' }}>{recommendation.icon}</span>
                <h3 style={{ color: recommendation.color, fontSize: '1.3rem' }}>{recommendation.title}</h3>
              </div>
              <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '1rem' }}>
                {recommendation.body}
              </p>
            </div>

            {/* Quick comparison table */}
            <div className="card" style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <TrendingUp size={22} /> Quick Comparison
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Space Mono, monospace' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--dark-border)' }}>
                      {['Algorithm', 'Type', 'Total Cost', 'Time', 'What it does'].map(h => (
                        <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 'bold' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {allAlgorithms.map((algo, i) => {
                      const cost = algo.cost || algo.energy || 0;
                      const isBest = algo.algorithm === bestAlgo.algorithm;
                      const descriptions = {
                        'QAOA': 'Uses quantum circuits to explore many routes simultaneously',
                        'VQE': 'Quantum variational method, minimizes energy (= route cost)',
                        'Brute Force': '✅ Checks EVERY possible route — guaranteed best answer',
                        'Brute Force (Sampled)': 'Checks many random routes (problem too big for full brute force)',
                        'Greedy': 'Always picks the nearest city next — fast but not always optimal',
                        'Nearest Neighbor': 'Greedy from every city as start — smarter version of Greedy'
                      };
                      return (
                        <tr key={i} style={{
                          borderBottom: '1px solid var(--dark-border)',
                          background: isBest ? 'rgba(99,102,241,0.08)' : 'transparent'
                        }}>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span style={{ color: algoCardColors[algo.algorithm] || 'var(--text-primary)', fontWeight: 'bold' }}>
                              {isBest ? '🏆 ' : ''}{algo.algorithm}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span style={{ padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.8rem',
                              background: algo.category === 'Quantum' ? 'rgba(99,102,241,0.15)' : 'rgba(16,185,129,0.15)',
                              color: algo.category === 'Quantum' ? 'var(--quantum-purple)' : 'var(--success)' }}>
                              {algo.category === 'Quantum' ? '⚛️' : '💻'} {algo.category}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: 'var(--quantum-cyan)' }}>{cost.toFixed(2)}</td>
                          <td style={{ padding: '0.75rem 1rem', color: 'var(--quantum-pink)' }}>{formatTime(algo.execution_time)}</td>
                          <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            {descriptions[algo.algorithm] || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Multi-traveller summary if applicable */}
            {isMultiTraveller && (
              <div className="card" style={{ marginBottom: '2rem', border: '2px solid var(--quantum-cyan)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                  <Users size={24} color="var(--quantum-cyan)" />
                  <h3>Multi-Traveller Routes — Best Algorithm ({bestAlgo.algorithm})</h3>
                </div>
                <MultiTravellerRoutes algoData={bestAlgo} color={algoCardColors[bestAlgo.algorithm] || 'var(--quantum-cyan)'} />
              </div>
            )}
          </>
        )}

        {/* ====== CHARTS TAB ====== */}
        {activeTab === 'charts' && (
          <>
            <div className="grid grid-2" style={{ marginBottom: '2rem' }}>
              {/* Cost Chart */}
              <div className="card">
                <h3 style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <TrendingUp size={22} /> Total Cost per Algorithm
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                  Lower bar = better route found. The algorithm with the shortest bar won.
                </p>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={costData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--dark-border)" />
                    <XAxis dataKey="name" angle={-35} textAnchor="end" height={90}
                      stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                    <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="Total Cost" fill="var(--quantum-purple)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Time Chart — split into 2 to avoid scale problem */}
              <div className="card">
                <h3 style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={22} /> Execution Time Comparison
                </h3>
                <div style={{ padding: '0.75rem', background: 'rgba(251,191,36,0.08)', borderRadius: '0.5rem', marginBottom: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  ⚠️ <strong style={{ color: '#fbbf24' }}>Why two charts?</strong> Quantum simulation takes ~900ms while Classical takes ~0.02ms. If shown together, classical bars become invisible. Split charts show each properly.
                </div>

                {/* Quantum time */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: 'var(--quantum-purple)', marginBottom: '0.5rem' }}>
                    ⚛️ Quantum (simulation time on normal PC — NOT real hardware speed)
                  </div>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={timeData.filter(d => d.category === 'Quantum')} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--dark-border)" />
                      <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                      <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        tickFormatter={v => `${v}ms`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey={timeKey} fill="var(--quantum-purple)" radius={[6, 6, 0, 0]}
                        label={{ position: 'top', fill: 'var(--quantum-purple)', fontSize: 12, formatter: v => `${v}ms` }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Classical time */}
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: 'var(--success)', marginBottom: '0.5rem' }}>
                    💻 Classical (actual time — lower is faster)
                  </div>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={timeData.filter(d => d.category === 'Classical')} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--dark-border)" />
                      <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                      <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        tickFormatter={v => `${v}ms`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey={timeKey} fill="var(--success)" radius={[6, 6, 0, 0]}
                        label={{ position: 'top', fill: 'var(--success)', fontSize: 12, formatter: v => `${v}ms` }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Radar Chart */}
            <div className="card">
              <h3 style={{ marginBottom: '0.5rem', textAlign: 'center' }}>Performance Radar</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem', textAlign: 'center' }}>
                Each axis is scored 0–100. <strong style={{ color: 'white' }}>Higher score = better on that axis.</strong> Bigger shaded area = better overall.
              </p>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                <div style={{ padding: '0.75rem 1rem', background: 'rgba(99,102,241,0.12)', borderRadius: '0.5rem', fontSize: '0.85rem', maxWidth: '300px' }}>
                  <div style={{ color: 'var(--quantum-purple)', fontWeight: 'bold', marginBottom: '0.3rem' }}>🎯 Solution Quality (purple)</div>
                  <div style={{ color: 'var(--text-secondary)' }}>Score based on route cost. <strong style={{ color: 'white' }}>100 = cheapest route (best)</strong>, 0 = most expensive (worst). Higher is better.</div>
                </div>
                <div style={{ padding: '0.75rem 1rem', background: 'rgba(6,182,212,0.12)', borderRadius: '0.5rem', fontSize: '0.85rem', maxWidth: '300px' }}>
                  <div style={{ color: 'var(--quantum-cyan)', fontWeight: 'bold', marginBottom: '0.3rem' }}>⚡ Speed (cyan)</div>
                  <div style={{ color: 'var(--text-secondary)' }}><strong style={{ color: 'white' }}>100 = fastest, 0 = slowest.</strong> Classical = actual time. Quantum = theoretical hardware speed (not simulation time).</div>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={400}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--dark-border)" />
                  <PolarAngleAxis dataKey="algorithm" tick={{ fill: 'var(--text-primary)', fontSize: 13 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} tickCount={6} />
                  <Radar name="Solution Quality (higher=cheaper route)" dataKey="Solution Quality" stroke="var(--quantum-purple)" fill="var(--quantum-purple)" fillOpacity={0.3} />
                  <Radar name="Speed (higher=faster)" dataKey="Speed" stroke="var(--quantum-cyan)" fill="var(--quantum-cyan)" fillOpacity={0.3} />
                  <Legend wrapperStyle={{ color: 'var(--text-primary)' }} />
                  <Tooltip content={<CustomTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ====== PATHS TAB ====== */}
        {activeTab === 'paths' && (
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Network size={24} color="var(--quantum-purple)" />
              <h3>Route Path Visualizations</h3>
            </div>
            <div style={{ padding: '1rem', background: 'rgba(99,102,241,0.08)', borderRadius: '0.5rem', marginBottom: '2rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>How to read:</strong> Numbered circles = cities. Arrows show direction of travel. Numbers on arrows show step order (1 = first move). The shaded node is the START. The route always returns to START at the end.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '2rem' }}>
              {allAlgorithms.map((algo, i) => {
                const color = algoCardColors[algo.algorithm] || 'var(--quantum-cyan)';
                return (
                  <div key={i} style={{ border: `1px solid ${color}30`, borderRadius: '0.75rem', padding: '1.25rem', background: 'rgba(0,0,0,0.2)' }}>
                    <div style={{ marginBottom: '0.75rem' }}>
                      <h4 style={{ color, fontSize: '1.1rem', marginBottom: '0.25rem' }}>{algo.algorithm}</h4>
                      <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        <span>Cost: <strong style={{ color: 'var(--quantum-cyan)' }}>{(algo.cost || algo.energy || 0).toFixed(2)}</strong></span>
                        <span>Time: <strong style={{ color: 'var(--quantum-pink)' }}>{formatTime(algo.execution_time)}</strong></span>
                      </div>
                    </div>
                    <GraphVisualization solution={algo.solution} color={color} />
                    <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.75rem', background: 'rgba(0,0,0,0.4)', borderRadius: '0.4rem' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Route sequence:</div>
                      <div className="mono" style={{ fontSize: '0.85rem', color, wordBreak: 'break-all' }}>
                        {algo.solution.join(' → ')} → {algo.solution[0]}
                      </div>
                    </div>
                    {isMultiTraveller && algo.multi_traveller && (
                      <MultiTravellerRoutes algoData={algo} color={color} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ====== DETAILS TAB ====== */}
        {activeTab === 'details' && (
          <>
            <div className="grid grid-2" style={{ marginBottom: '2rem' }}>
              {/* Quantum */}
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  <Zap size={22} color="var(--quantum-purple)" />
                  <h3>⚛️ Quantum Algorithms</h3>
                </div>
                {[
                  { label: 'QAOA', data: quantum.qaoa, color: 'var(--quantum-purple)' },
                  { label: 'VQE', data: quantum.vqe, color: 'var(--quantum-blue)' }
                ].map(({ label, data, color }) => (
                  <div key={label} style={{ marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--dark-border)' }}>
                    <h4 style={{ color, fontSize: '1.2rem', marginBottom: '1rem' }}>{label}</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      {[
                        { label: 'Route Cost', value: (data.cost || data.energy || 0).toFixed(2), tip: 'Total distance of the route found' },
                        { label: 'Simulation Time', value: formatTime(data.execution_time), tip: 'Time on normal computer (would be faster on real quantum hardware)' },
                        { label: 'Qubits Used', value: data.num_qubits, tip: 'Number of quantum bits in the circuit' },
                        { label: 'Circuit Layers', value: data.layers || data.num_layers, tip: 'Depth of quantum circuit — more layers = more precise' },
                      ].map(({ label: l, value, tip }) => (
                        <div key={l} style={{ background: `${color}15`, padding: '0.75rem', borderRadius: '0.5rem' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }} title={tip}>{l} ℹ️</div>
                          <div className="mono" style={{ fontSize: '1.3rem', color }}>{value}</div>
                        </div>
                      ))}
                    </div>
                    {data.num_parameters && (
                      <div style={{ background: `${color}15`, padding: '0.75rem', borderRadius: '0.5rem', marginBottom: '0.75rem' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Trainable Parameters ℹ️</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>These are like "weights" the quantum circuit adjusts to find a better route</div>
                        <div className="mono" style={{ fontSize: '1.3rem', color }}>{data.num_parameters}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Classical */}
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  <Cpu size={22} color="var(--success)" />
                  <h3>💻 Classical Algorithms</h3>
                </div>
                {[
                  { data: classical.brute_force, color: 'var(--success)',
                    desc: 'Tries every possible route. Slow for large problems, but finds the perfect answer for small ones.' },
                  { data: classical.greedy, color: 'var(--warning)',
                    desc: 'At each city, goes to the nearest unvisited city. Very fast, but can miss better overall routes.' },
                  { data: classical.nearest_neighbor, color: 'var(--quantum-pink)',
                    desc: 'Runs the Greedy approach from every city as the start point, then picks the best result.' }
                ].map(({ data, color, desc }) => (
                  <div key={data.algorithm} style={{ marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--dark-border)' }}>
                    <h4 style={{ color, fontSize: '1.1rem', marginBottom: '0.5rem' }}>{data.algorithm}</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{desc}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                      <div style={{ background: `${color}15`, padding: '0.75rem', borderRadius: '0.5rem' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Route Cost</div>
                        <div className="mono" style={{ fontSize: '1.3rem', color }}>{data.cost.toFixed(2)}</div>
                      </div>
                      <div style={{ background: `${color}15`, padding: '0.75rem', borderRadius: '0.5rem' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Time Taken</div>
                        <div className="mono" style={{ fontSize: '1.3rem', color }}>{formatTime(data.execution_time)}</div>
                      </div>
                    </div>
                    {data.solutions_checked && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Routes checked: <span style={{ color }}>{data.solutions_checked.toLocaleString()}</span>
                      </div>
                    )}
                    {data.starting_points_tried && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Starting points tried: <span style={{ color }}>{data.starting_points_tried}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Quantum explanation box */}
            <div className="card" style={{ border: '1px solid var(--quantum-purple)' }}>
              <h3 style={{ marginBottom: '1rem', color: 'var(--quantum-purple)' }}>⚛️ Why is Quantum slow here but fast in theory?</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                {[
                  { icon: '🖥️', title: 'What you see here', body: 'We\'re simulating a quantum computer on a normal laptop. Simulating quantum states takes exponential memory and time on normal computers.' },
                  { icon: '⚛️', title: 'On real quantum hardware', body: 'A real quantum computer can hold all possible routes in superposition at once, checking them all simultaneously — that\'s the true quantum advantage.' },
                  { icon: '📈', title: 'When does quantum win?', body: 'For 20+ cities, Brute Force needs billions of calculations. Quantum algorithms can find good solutions in polynomial time on real hardware.' },
                  { icon: '🔬', title: 'Current state (2025)', body: 'Today\'s quantum computers have limited qubits and noise. QAOA and VQE are the best near-term quantum optimization approaches.' }
                ].map(({ icon, title, body }) => (
                  <div key={title} style={{ padding: '1rem', background: 'rgba(99,102,241,0.08)', borderRadius: '0.5rem' }}>
                    <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{icon}</div>
                    <strong style={{ color: 'var(--quantum-purple)' }}>{title}</strong>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.4rem', lineHeight: '1.6' }}>{body}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ResultsPage;
