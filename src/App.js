import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import InputPage from './components/InputPage';
import ResultsPage from './components/ResultsPage';
import './App.css';

function App() {
  const [results, setResults] = useState(null);

  return (
    <Router>
      <Routes>
        <Route path="/" element={<InputPage setResults={setResults} />} />
        <Route path="/results" element={<ResultsPage results={results} />} />
      </Routes>
    </Router>
  );
}

export default App;
