import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Activity } from 'lucide-react';

function InputPage({ setResults }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [matrixSize, setMatrixSize] = useState(5);
  const [problemType, setProblemType] = useState('tsp');
  const [matrix, setMatrix] = useState([]);
  const [inputMode, setInputMode] = useState('generate'); // 'generate' or 'manual'
  const [numTravellers, setNumTravellers] = useState(1);

  const generateRandomMatrix = (size) => {
    const newMatrix = Array(size).fill(0).map(() => 
      Array(size).fill(0).map(() => Math.floor(Math.random() * 100) + 1)
    );
    
    // Make diagonal zero (distance to itself)
    for (let i = 0; i < size; i++) {
      newMatrix[i][i] = 0;
    }
    
    setMatrix(newMatrix);
  };

  const handleMatrixCellChange = (row, col, value) => {
    const newMatrix = [...matrix];
    newMatrix[row][col] = parseInt(value) || 0;
    setMatrix(newMatrix);
  };

  const createEmptyMatrix = (size) => {
    const newMatrix = Array(size).fill(0).map(() => Array(size).fill(0));
    setMatrix(newMatrix);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (matrix.length === 0) {
      alert('Please generate a problem instance first!');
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
          problem_instance: matrix,
          problem_type: problemType,
          num_travellers: numTravellers
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setResults(data);
        navigate('/results');
      } else {
        alert('Error: ' + (data.error || 'Unknown error occurred'));
      }
    } catch (error) {
      alert('Failed to connect to server: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-wrapper">
      <div className="header">
        <h1><Zap size={48} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '1rem' }} />Quantum Optimizer</h1>
        <p>Compare quantum and classical optimization algorithms</p>
        <div className="quantum-badge">
          <Activity size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '0.5rem' }} />
          QAOA · VQE · Classical Solvers
        </div>
      </div>

      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div className="card">
          <h2 style={{ marginBottom: '1.5rem', fontSize: '1.8rem' }}>Problem Configuration</h2>
          
          <form onSubmit={handleSubmit}>
            <div className="grid grid-2">
              <div className="input-group">
                <label>Problem Type</label>
                <select 
                  value={problemType}
                  onChange={(e) => setProblemType(e.target.value)}
                >
                  <option value="tsp">Traveling Salesman Problem (TSP)</option>
                  <option value="optimization">General Optimization</option>
                </select>
              </div>

              <div className="input-group">
                <label>Matrix Size (Number of Cities/Nodes)</label>
                <input 
                  type="number" 
                  min="3" 
                  max="10"
                  value={matrixSize}
                  onChange={(e) => setMatrixSize(parseInt(e.target.value))}
                />
              </div>
            </div>

            {/* Number of Travellers - only show for TSP */}
            {problemType === 'tsp' && (
              <div className="input-group" style={{ marginTop: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  🧭 Number of Travellers
                  <span style={{ 
                    fontSize: '0.8rem', 
                    color: 'var(--text-secondary)', 
                    fontWeight: 'normal',
                    background: 'rgba(99,102,241,0.15)',
                    padding: '0.15rem 0.5rem',
                    borderRadius: '0.25rem'
                  }}>
                    {numTravellers === 1 ? 'Single Traveller (Classic TSP)' : `${numTravellers} Travellers — cities split among them`}
                  </span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
                  <input
                    type="range"
                    min="1"
                    max={Math.max(1, Math.floor(matrixSize / 2))}
                    value={numTravellers}
                    onChange={(e) => setNumTravellers(parseInt(e.target.value))}
                    style={{ flex: 1 }}
                  />
                  <span className="mono" style={{ 
                    fontSize: '1.5rem', 
                    color: 'var(--quantum-cyan)', 
                    minWidth: '2rem',
                    textAlign: 'center'
                  }}>
                    {numTravellers}
                  </span>
                </div>
                {numTravellers > 1 && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                    All travellers start and return to City 0 (depot). {matrixSize - 1} cities will be split among {numTravellers} travellers (~{Math.ceil((matrixSize - 1) / numTravellers)} cities each).
                  </p>
                )}
              </div>
            )}

            <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ marginRight: '1rem', color: 'var(--text-secondary)' }}>Input Mode:</label>
                <button 
                  type="button"
                  className={`button ${inputMode === 'generate' ? 'button-primary' : 'button-secondary'}`}
                  onClick={() => setInputMode('generate')}
                  style={{ marginRight: '1rem' }}
                >
                  Random Generation
                </button>
                <button 
                  type="button"
                  className={`button ${inputMode === 'manual' ? 'button-primary' : 'button-secondary'}`}
                  onClick={() => setInputMode('manual')}
                >
                  Manual Input
                </button>
              </div>

              {inputMode === 'generate' ? (
                <button 
                  type="button"
                  className="button button-secondary"
                  onClick={() => generateRandomMatrix(matrixSize)}
                >
                  Generate Random Problem Instance
                </button>
              ) : (
                <button 
                  type="button"
                  className="button button-secondary"
                  onClick={() => createEmptyMatrix(matrixSize)}
                >
                  Create Empty Matrix for Manual Input
                </button>
              )}
            </div>

            {matrix.length > 0 && (
              <div style={{ marginTop: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
                  Cost Matrix (Distance between nodes)
                  {inputMode === 'manual' && (
                    <span style={{ fontSize: '0.9rem', marginLeft: '1rem', color: 'var(--warning)' }}>
                      Click cells to edit values
                    </span>
                  )}
                </h3>
                <div style={{ 
                  overflowX: 'auto',
                  background: 'rgba(0, 0, 0, 0.3)',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--dark-border)'
                }}>
                  <table style={{ 
                    width: '100%', 
                    borderCollapse: 'collapse',
                    fontFamily: 'Space Mono, monospace'
                  }}>
                    <thead>
                      <tr>
                        <th style={{ padding: '0.5rem', color: 'var(--quantum-purple)' }}></th>
                        {matrix[0].map((_, i) => (
                          <th key={i} style={{ padding: '0.5rem', color: 'var(--quantum-purple)' }}>
                            {i}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, i) => (
                        <tr key={i}>
                          <td style={{ 
                            padding: '0.5rem', 
                            fontWeight: 'bold',
                            color: 'var(--quantum-purple)'
                          }}>
                            {i}
                          </td>
                          {row.map((cell, j) => (
                            <td key={j} style={{ 
                              padding: '0.5rem', 
                              textAlign: 'center',
                            }}>
                              {inputMode === 'manual' ? (
                                <input
                                  type="number"
                                  value={cell}
                                  onChange={(e) => handleMatrixCellChange(i, j, e.target.value)}
                                  disabled={i === j}
                                  style={{
                                    width: '60px',
                                    padding: '0.25rem',
                                    background: i === j ? 'rgba(0,0,0,0.5)' : 'rgba(99, 102, 241, 0.1)',
                                    border: '1px solid var(--dark-border)',
                                    borderRadius: '0.25rem',
                                    color: 'var(--text-primary)',
                                    textAlign: 'center',
                                    fontFamily: 'Space Mono, monospace'
                                  }}
                                />
                              ) : (
                                <span style={{ 
                                  color: cell === 0 ? 'var(--text-secondary)' : 'var(--text-primary)'
                                }}>
                                  {cell}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ marginTop: '2rem', textAlign: 'center' }}>
              <button 
                type="submit"
                className="button button-primary"
                disabled={loading || matrix.length === 0}
                style={{ minWidth: '200px' }}
              >
                {loading ? (
                  <span className="loading">
                    <span>Computing</span>
                    <span className="loading-dots">
                      <span className="loading-dot"></span>
                      <span className="loading-dot"></span>
                      <span className="loading-dot"></span>
                    </span>
                  </span>
                ) : (
                  'Solve Problem'
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>About This Tool</h3>
          <p style={{ color: 'var(--text-secondary)', lineHeight: '1.8', marginBottom: '1rem' }}>
            This tool compares quantum algorithms (QAOA and VQE) with classical algorithms 
            (Brute Force, Greedy, and Nearest Neighbor) for solving optimization problems. 
            Generate a problem instance, submit it, and view comprehensive analysis of how 
            different approaches perform on the same problem.
          </p>
          
          <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem', color: 'var(--quantum-cyan)' }}>
            How to verify solution correctness:
          </h4>
          <ul style={{ color: 'var(--text-secondary)', lineHeight: '1.8', paddingLeft: '2rem' }}>
            <li><strong>Compare costs:</strong> Lower cost = better solution. The algorithm with lowest cost found the best path.</li>
            <li><strong>Check solution path:</strong> Verify it visits all nodes exactly once and returns to start.</li>
            <li><strong>Brute Force baseline:</strong> For small problems (≤7 nodes), Brute Force tries all possibilities and gives the optimal solution.</li>
            <li><strong>Manual verification:</strong> Add up distances in the solution path using the matrix to verify the reported cost.</li>
          </ul>

          <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem', color: 'var(--quantum-cyan)' }}>
            Input Options:
          </h4>
          <ul style={{ color: 'var(--text-secondary)', lineHeight: '1.8', paddingLeft: '2rem' }}>
            <li><strong>Random Generation:</strong> Automatically creates a symmetric distance matrix with random values.</li>
            <li><strong>Manual Input:</strong> Enter your own cost matrix. Set diagonal to 0 (distance from node to itself).</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default InputPage;
