import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Map from './Map';
import projectsData from './data/projects.json';
import './styles.css';
import './index.css';

function App() {
  return (
    <div className="app-container">
      <h1>India Projects Map</h1>
      <Map projects={projectsData} />
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);