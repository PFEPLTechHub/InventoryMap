import Map from './Map';
import projectsData from './data/projects.json';
import './styles.css';

function App() {
  return (
    <div className="app-container">
      <h1>India Projects Map</h1>
      <Map projects={projectsData} />
    </div>
  );
}

export default App;