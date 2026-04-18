import React from 'react';

function Loader() {
  return (
    <div className="quantum-loader" aria-label="Running solver suite" role="status">
      <div className="quantum-loader-circuit">
        <span className="quantum-loader-node" />
        <span className="quantum-loader-link" />
        <span className="quantum-loader-node" />
        <span className="quantum-loader-link" />
        <span className="quantum-loader-node quantum-loader-node-active" />
      </div>
      <span className="quantum-loader-label">Resolving circuit state</span>
    </div>
  );
}

export default Loader;
