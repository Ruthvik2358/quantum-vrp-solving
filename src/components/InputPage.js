import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Activity, Database, FlaskConical, Orbit, Sparkles } from 'lucide-react';
import Loader from './Loader';

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

function InputPage({ setResults }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [matrixSize, setMatrixSize] = useState(5);
  const [problemType, setProblemType] = useState('tsp');
  const [matrix, setMatrix] = useState([]);
  const [inputMode, setInputMode] = useState('generate');
  const [numTravellers, setNumTravellers] = useState(1);

  const maxTravellers = Math.max(1, Math.floor(matrixSize / 2));

  const normalizeMatrix = (sourceMatrix) =>
    sourceMatrix.map((row) => row.map((cell) => Number.parseInt(cell, 10) || 0));

  const resizeMatrix = (size, sourceMatrix = []) =>
    Array.from({ length: size }, (_, rowIndex) =>
      Array.from({ length: size }, (_, colIndex) => {
        if (rowIndex === colIndex) return '0';
        return sourceMatrix[rowIndex]?.[colIndex]?.toString() ?? '0';
      })
    );

  const generateRandomMatrix = (size) => {
    const nextMatrix = Array.from({ length: size }, (_, rowIndex) =>
      Array.from({ length: size }, (_, colIndex) => {
        if (rowIndex === colIndex) return '0';
        return String(Math.floor(Math.random() * 90) + 10);
      })
    );
    setMatrix(nextMatrix);
  };

  const createEmptyMatrix = (size) => {
    setMatrix(resizeMatrix(size));
  };

  const handleMatrixCellChange = (row, col, value) => {
    if (!/^\d*$/.test(value)) return;

    setMatrix((current) =>
      current.map((currentRow, rowIndex) =>
        currentRow.map((cell, colIndex) => {
          if (rowIndex !== row || colIndex !== col) return cell;
          return value;
        })
      )
    );
  };

  const handleMatrixSizeChange = (value) => {
    const nextSize = Number.parseInt(value, 10);
    if (Number.isNaN(nextSize)) return;
    setMatrixSize(nextSize);
    setNumTravellers((current) => Math.min(current, Math.max(1, Math.floor(nextSize / 2))));
    setMatrix((current) => (current.length ? resizeMatrix(nextSize, current) : current));
  };

  useEffect(() => {
    if (inputMode === 'manual' && matrix.length === 0) {
      setMatrix(resizeMatrix(matrixSize));
    }
  }, [inputMode, matrix.length, matrixSize]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (matrix.length === 0) {
      alert('Generate or define a matrix before launching the analysis.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/solve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          problem_instance: normalizeMatrix(matrix),
          problem_type: problemType,
          num_travellers: numTravellers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(`Error: ${data.error || 'Unknown error occurred'}`);
        return;
      }

      setResults(data);
      navigate('/results');
    } catch (error) {
      alert(`Failed to connect to server: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const matrixStats = useMemo(() => {
    if (!matrix.length) {
      return {
        minimum: 0,
        maximum: 0,
        nonZeroCount: 0,
      };
    }

    const values = normalizeMatrix(matrix).flat().filter((value) => value > 0);
    return {
      minimum: values.length ? Math.min(...values) : 0,
      maximum: values.length ? Math.max(...values) : 0,
      nonZeroCount: values.length,
    };
  }, [matrix]);

  return (
    <motion.div
      className="page-wrapper"
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
    >
      <div className="page-shell">
        <motion.div className="hero-shell hero-shell-light" variants={fadeUp} transition={{ duration: 0.2 }}>
          <div className="hero-copy">
            <div className="eyebrow">Quantum Route Research Console</div>
            <h1>Vehicle Routing Problem Solver<br />By Quantum Computing</h1>
            <p>
              Define the problem envelope, synthesize or edit a route matrix, and prepare a calm,
              lab-grade benchmark flow across QAOA, VQE, and Brute Force.
            </p>
            <div className="hero-badges">
              <span className="hero-badge">
                <Orbit size={15} />
                Quantum tracks
              </span>
              <span className="hero-badge">
                <FlaskConical size={15} />
                Simulation setup
              </span>
              <span className="hero-badge">
                <Database size={15} />
                Matrix input
              </span>
            </div>
          </div>

          <div className="hero-aside">
            <div className="metric-card metric-card-compact">
              <span className="metric-label">Active solvers</span>
              <strong className="metric-value metric-value-stacked">QAOA, VQE, Brute Force</strong>
            </div>
            <div className="metric-card metric-card-compact">
              <span className="metric-label">Matrix size</span>
              <strong className="metric-value">{matrixSize} × {matrixSize}</strong>
            </div>
            <div className="metric-card metric-card-compact">
              <span className="metric-label">Routes</span>
              <strong className="metric-value">{numTravellers === 1 ? 'Single route mode' : `${numTravellers} routes active`}</strong>
            </div>
          </div>
        </motion.div>

        <form onSubmit={handleSubmit} className="workspace-grid workspace-grid-light">
          <motion.section className="card panel panel-large" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Simulation Setup</div>
                <h2>Problem configuration</h2>
              </div>
              <div className="status-pill status-pill-light">
                <Activity size={15} />
                Ready
              </div>
            </div>

            <div className="control-grid">
              <label className="field">
                <span className="field-label">Problem domain</span>
                <select value={problemType} onChange={(event) => setProblemType(event.target.value)}>
                  <option value="tsp">Traveling Salesman Problem</option>
                  <option value="optimization">General Optimization</option>
                </select>
              </label>

              <label className="field">
                <span className="field-label">Node count</span>
                <input
                  type="number"
                  min="3"
                  max="10"
                  value={matrixSize}
                  onChange={(event) => handleMatrixSizeChange(event.target.value)}
                />
              </label>
            </div>

            {problemType === 'tsp' && (
              <div className="traveller-panel traveller-panel-light">
                <div className="traveller-header">
                  <div>
                    <div className="field-label">Traveller allocation</div>
                    <p className="support-copy">
                      Allocate route density from a single closed tour to a depot-split configuration.
                    </p>
                  </div>
                  <div className="traveller-value mono">{numTravellers}</div>
                </div>
                <input
                  className="slider-light"
                  type="range"
                  min="1"
                  max={maxTravellers}
                  value={numTravellers}
                  onChange={(event) => setNumTravellers(Number.parseInt(event.target.value, 10))}
                />
                <div className="traveller-scale">
                  <span>Single route</span>
                  <span>{maxTravellers} max</span>
                </div>
              </div>
            )}

            <div className="segmented-control">
              <button
                type="button"
                className={`segment ${inputMode === 'generate' ? 'segment-active' : ''}`}
                onClick={() => setInputMode('generate')}
              >
                Randomized matrix
              </button>
              <button
                type="button"
                className={`segment ${inputMode === 'manual' ? 'segment-active' : ''}`}
                onClick={() => setInputMode('manual')}
              >
                Manual matrix
              </button>
            </div>

            <div className="action-row">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => (inputMode === 'generate' ? generateRandomMatrix(matrixSize) : createEmptyMatrix(matrixSize))}
              >
                {inputMode === 'generate' ? 'Synthesize candidate matrix' : 'Initialize editable grid'}
              </button>
              <button type="submit" className="button button-primary" disabled={loading || matrix.length === 0}>
                {loading ? <Loader /> : 'Launch comparative analysis'}
              </button>
            </div>
          </motion.section>

          <motion.section className="card panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Study Brief</div>
                <h2>Briefing notes</h2>
              </div>
              <Sparkles size={16} className="icon-soft" />
            </div>
            <div className="stack-list">
              <div className="insight-block insight-block-light">
                <span className="metric-label">Quantum set</span>
                <p>QAOA and VQE provide two circuit-driven heuristic views over the same route matrix.</p>
              </div>
              <div className="insight-block insight-block-light">
                <span className="metric-label">Classical anchor</span>
                <p>Brute Force remains the exact or sampled classical control for quality benchmarking.</p>
              </div>
              <div className="insight-block insight-block-light">
                <span className="metric-label">Verification</span>
                <p>Use the resulting route sequence, total objective, and solver timing as the comparison basis.</p>
              </div>
            </div>
          </motion.section>

          <motion.section className="card panel panel-large matrix-panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Distance Matrix Workspace</div>
                <h2>Matrix input</h2>
              </div>
              {matrix.length > 0 && (
                <div className="status-pill status-pill-light status-pill-muted">
                  <span className="mono">{matrixStats.nonZeroCount}</span>
                  active entries
                </div>
              )}
            </div>

            {matrix.length === 0 ? (
              <div className="empty-state empty-state-light">
                <Database size={26} />
                <p>No matrix loaded</p>
                <span>Generate or manually create a matrix</span>
              </div>
            ) : (
              <>
                <div className="matrix-toolbar">
                  <div className="matrix-stat">
                    <span className="metric-label">Minimum edge</span>
                    <strong className="mono">{matrixStats.minimum}</strong>
                  </div>
                  <div className="matrix-stat">
                    <span className="metric-label">Maximum edge</span>
                    <strong className="mono">{matrixStats.maximum}</strong>
                  </div>
                  <div className="matrix-stat">
                    <span className="metric-label">Edit mode</span>
                    <strong>{inputMode === 'manual' ? 'Interactive' : 'Read only'}</strong>
                  </div>
                </div>

                <div className="matrix-shell">
                  <table className="matrix-table matrix-table-light">
                    <thead>
                      <tr>
                        <th className="matrix-corner">i / j</th>
                        {matrix[0].map((_, columnIndex) => (
                          <th key={columnIndex} className="mono">N{columnIndex}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          <th className="mono">N{rowIndex}</th>
                          {row.map((cell, columnIndex) => {
                            const diagonal = rowIndex === columnIndex;
                            return (
                              <td key={columnIndex} className={diagonal ? 'matrix-cell matrix-cell-diagonal' : 'matrix-cell'}>
                                {inputMode === 'manual' ? (
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={cell}
                                    disabled={diagonal}
                                    onFocus={(event) => event.target.select()}
                                    onChange={(event) => handleMatrixCellChange(rowIndex, columnIndex, event.target.value)}
                                    className="matrix-input mono"
                                  />
                                ) : (
                                  <span className="mono">{Number.parseInt(cell, 10) || 0}</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </motion.section>

          <motion.section className="card panel" variants={fadeUp} transition={{ duration: 0.18 }}>
            <div className="panel-heading">
              <div>
                <div className="section-kicker">Method Notes</div>
                <h2>Documentation notes</h2>
              </div>
            </div>
            <div className="stack-list">
              <div className="doc-block">
                <strong>Small instances</strong>
                <p>Brute Force remains the benchmark reference because it fully enumerates the route space.</p>
              </div>
              <div className="doc-block">
                <strong>Quantum timing</strong>
                <p>Observed runtime reflects <span className="doc-highlight">simulation overhead</span>, not native QPU timing.</p>
              </div>
              <div className="doc-block">
                <strong>Input hygiene</strong>
                <p>Keep the diagonal at zero and verify edge weights before launching the study.</p>
              </div>
            </div>
          </motion.section>
        </form>
      </div>
    </motion.div>
  );
}

export default InputPage;
