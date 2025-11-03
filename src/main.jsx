import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import InventoryMap from './Map';
import TransactionDetails from './components/TransactionDetails';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <div className="app">
        <Routes>
          <Route path="/" element={<InventoryMap />} />
          <Route path="/transaction/:id" element={<TransactionDetails />} />
        </Routes>
      </div>
    </Router>
  </React.StrictMode>
);