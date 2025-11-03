import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';
import ProjectModal from './components/ProjectModal';
import './styles.css';

// Simple Error Boundary Component
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error in component:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <div>Something went wrong with the map. Please try refreshing the page.</div>;
    }
    return this.props.children;
  }
}

function Map({ projects }) {
  const mapRef = useRef();
  const geoJsonLayerRef = useRef();
  const [viewMode, setViewMode] = useState('minimal'); // 'minimal' for Minimalistic Map View, 'osm' for OSM Map View, 'satellite' for Satellite View
  const [selectedProject, setSelectedProject] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0, // No fill
  };

  // Handle state layer (no tooltip or popup on click)
  const onEachState = (feature, layer) => {
    const stateName = feature.properties.name || 'Unknown';

    layer.on({
      click: () => {
        // Future: Zoom to state bounds and show cities
        console.log(`Clicked state: ${stateName}`);
      },
    });
  };

  // Calculate centroid for state labels with error handling
  const getCentroid = (feature) => {
    try {
      const geoJsonLayer = L.geoJSON(feature);
      const bounds = geoJsonLayer.getBounds();
      if (bounds.isValid()) {
        const center = bounds.getCenter();
        return [center.lat, center.lng];
      } else {
        console.warn(`Invalid bounds for feature: ${feature.properties.name || 'Unknown'}`, bounds);
        return [0, 0]; // Fallback position
      }
    } catch (error) {
      console.error(`Error calculating centroid for feature: ${feature.properties.name || 'Unknown'}`, error);
      return [0, 0]; // Fallback position
    }
  };

  // List of eastern states for special handling
  const easternStates = [
    'Arunachal Pradesh',
    'Assam',
    'Meghalaya',
    'Manipur',
    'Mizoram',
    'Nagaland',
    'Tripura'
  ];

  // Adjust label position to avoid overlapping with project markers and other state labels
  const adjustLabelPosition = (centroid, stateName, allCentroids, projects) => {
    let [lat, lng] = centroid;
    const proximityThreshold = 0.5; // Distance threshold in degrees

    // Avoid overlap with project markers
    for (const project of projects) {
      const distance = Math.sqrt(
        Math.pow(project.lat - lat, 2) + Math.pow(project.lng - lng, 2)
      );
      if (distance < proximityThreshold) {
        lat += 0.5; // Nudge north
        lng += 0.5; // Nudge east
        break;
      }
    }

    // Custom offsets for eastern states to reduce crowding
    if (easternStates.includes(stateName)) {
      switch (stateName) {
        case 'Arunachal Pradesh':
          lat += 1.0; // Move north
          break;
        case 'Assam':
          lat -= 0.5; // Move south
          lng += 0.5; // Move east
          break;
        case 'Meghalaya':
          lat -= 0.8; // Move south
          lng -= 0.3; // Move west
          break;
        case 'Manipur':
          lat -= 0.5; // Move south
          lng += 1.0; // Move east
          break;
        case 'Mizoram':
          lat -= 1.0; // Move south
          lng += 0.2; // Move east
          break;
        case 'Nagaland':
          lat += 0.5; // Move north
          lng += 0.8; // Move east
          break;
        case 'Tripura':
          lat -= 1.2; // Move south
          lng -= 0.5; // Move west
          break;
        default:
          break;
      }
    }

    return [lat, lng];
  };

  // Filter out features with invalid geometries
  const validFeatures = statesGeoJSON.features?.filter((feature) => {
    try {
      const geoJsonLayer = L.geoJSON(feature);
      const bounds = geoJsonLayer.getBounds();
      return bounds.isValid();
    } catch (error) {
      console.warn(`Skipping invalid feature: ${feature.properties.name || 'Unknown'}`, error);
      return false;
    }
  }) || [];

  // Get all centroids for label adjustment
  const allCentroids = validFeatures.map(feature => ({
    name: feature.properties.name || 'Unknown',
    centroid: getCentroid(feature)
  }));

  // Fit map bounds to GeoJSON data
  useEffect(() => {
    if (mapRef.current && validFeatures.length > 0) {
      try {
        const bounds = L.geoJSON(validFeatures).getBounds();
        if (bounds.isValid()) {
          mapRef.current.fitBounds(bounds, { padding: [50, 50] });
          console.log('GeoJSON bounds:', bounds);
        } else {
          console.error('Invalid bounds for valid features:', bounds);
        }
      } catch (error) {
        console.error('Error calculating GeoJSON bounds:', error);
      }
    } else {
      console.log('No valid GeoJSON features found:', validFeatures);
    }
  }, []);

  // Fix for Leaflet marker icons in React
  useEffect(() => {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  }, []);

  // Toggle between view modes
  const toggleViewMode = (mode) => {
    setViewMode(mode);
  };

  // Handle project click
  const handleProjectClick = (project) => {
    setSelectedProject(project);
    setIsModalOpen(true);
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedProject(null);
  };

  return (
    <ErrorBoundary>
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div>
          <MapContainer
            center={[22.5937, 78.9629]} // Center of India
            zoom={5}
            style={{ height: '500px', width: '1000px' }} // Current size
            zoomControl={true}
            whenCreated={(map) => {
              mapRef.current = map;
              console.log('Map initialized with center and zoom:', map.getCenter(), map.getZoom());
            }}
          >
            {/* Tile Layer for OSM Map View (OpenWorld dataset) */}
            {viewMode === 'osm' && (
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
            )}

            {/* Tile Layer for Satellite View */}
            {viewMode === 'satellite' && (
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution='© <a href="https://www.esri.com/">Esri</a> contributors'
              />
            )}

            {/* No TileLayer for Minimalistic Map View (plain gray background) */}
            {viewMode === 'minimal' && null}

            {/* State outlines */}
            {validFeatures.length > 0 ? (
              <GeoJSON
                ref={geoJsonLayerRef}
                data={validFeatures}
                style={stateStyle}
                onEachFeature={onEachState}
                eventHandlers={{
                  add: () => {
                    console.log('GeoJSON layer added successfully');
                    if (geoJsonLayerRef.current) {
                      console.log('GeoJSON layer features:', geoJsonLayerRef.current.getLayers());
                    }
                  },
                  error: (error) => {
                    console.error('Error adding GeoJSON layer:', error);
                  },
                }}
              />
            ) : (
              console.log('No valid GeoJSON features to render')
            )}

            {/* State labels - only render in Minimal and Satellite views */}
            {viewMode !== 'osm' && validFeatures.map((feature, index) => {
              let stateName = feature.properties.name || 'Unknown';
              // Shorten the name for Dadra and Nagar Haveli and Daman and Diu
              if (stateName === 'Dadra and Nagar Haveli and Daman and Diu') {
                stateName = 'Daman and Diu';
              }
              const centroid = getCentroid(feature);
              const adjustedPosition = adjustLabelPosition(centroid, stateName, allCentroids, projects);
              const isEasternState = easternStates.includes(stateName);

              return (
                <Marker
                  key={index}
                  position={adjustedPosition}
                  icon={L.divIcon({
                    className: `state-label ${viewMode === 'satellite' ? 'satellite-view' : 'map-view'} ${isEasternState ? 'eastern-state' : ''}`,
                    html: `<div>${stateName}</div>`,
                    iconSize: [80, 16],
                    iconAnchor: [40, 8],
                  })}
                />
              );
            })}

            {/* Project markers with tooltips */}
            {projects.map((project, index) => (
              <CircleMarker
                key={`${index}-${viewMode}`}
                center={[project.lat, project.lng]}
                radius={5}
                color={viewMode === 'satellite' ? '#ff0000' : '#0078A8'} // Red in satellite, blue in minimal and osm
                fillColor={viewMode === 'satellite' ? '#ff0000' : '#0078A8'} // Red in satellite, blue in minimal and osm
                fillOpacity={0.8}
                className="project-marker"
                eventHandlers={{
                  click: () => handleProjectClick(project),
                }}
              >
                <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
                  <div>
                    <strong>Project:</strong> {project.name}<br />
                    <strong>City:</strong> {project.city || 'Unknown'}
                  </div>
                </Tooltip>
              </CircleMarker>
            ))}
          </MapContainer>

          {/* Table of projects, cities, and states */}
          <div style={{ marginTop: '20px', width: '1000px' }}>
            <h3>Projects List</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #ccc' }}>
              <thead>
                <tr style={{ backgroundColor: '#f0f0f0' }}>
                  <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Project Name</th>
                  <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>City</th>
                  <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>State</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project, index) => (
                  <tr key={index}>
                    <td style={{ border: '1px solid #ccc', padding: '8px' }}>{project.name}</td>
                    <td style={{ border: '1px solid #ccc', padding: '8px' }}>{project.city || 'Unknown'}</td>
                    <td style={{ border: '1px solid #ccc', padding: '8px' }}>{project.state || 'Unknown'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Toggle Buttons Outside the Map */}
        <div style={{ marginLeft: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            onClick={() => toggleViewMode('minimal')}
            className={viewMode === 'minimal' ? 'active-view-btn' : 'view-btn'}
          >
            Minimal Map View
          </button>
          <button
            onClick={() => toggleViewMode('osm')}
            className={viewMode === 'osm' ? 'active-view-btn' : 'view-btn'}
          >
            OSM Map View
          </button>
          <button
            onClick={() => toggleViewMode('satellite')}
            className={viewMode === 'satellite' ? 'active-view-btn' : 'view-btn'}
          >
            Satellite View
          </button>
        </div>
      </div>

      {/* Project Modal */}
      {selectedProject && (
        <ProjectModal
          project={selectedProject}
          isOpen={isModalOpen}
          onClose={handleModalClose}
        />
      )}

      {/* CSS for styling the buttons, state labels, and project markers */}
      <style>
        {`
          .view-btn {
            background-color: #0078A8;
            color: white;
            border: none;
            padding: 8px 16px;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            border-radius: 4px;
            transition: background-color 0.3s;
          }

          .view-btn:hover {
            background-color: #005d82;
          }

          .active-view-btn {
            background-color: #005d82;
            color: white;
            border: none;
            padding: 8px 16px;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            border-radius: 4px;
            box-shadow: 0 0 5px rgba(0, 0, 0, 0.3);
          }

          .state-label {
            background: none !important;
            border: none !important;
            font-size: 11px;
            font-weight: bold;
            text-align: center;
            pointer-events: none;
            z-index: 500 !important;
          }

          .state-label.eastern-state {
            font-size: 9px; /* Smaller font for eastern states */
          }

          .state-label.map-view {
            color: #333;
            text-shadow: 1px 1px 1px rgba(255, 255, 255, 0.8);
          }

          .state-label.satellite-view {
            color: #ffffff;
            text-shadow: 1px 1px 1px rgba(0, 0, 0, 0.8);
          }

          .state-label div {
            white-space: nowrap;
          }

          .project-marker {
            z-index: 1000 !important;
          }

          .project-marker:hover {
            z-index: 1100 !important;
          }
        `}
      </style>
    </ErrorBoundary>
  );
}

export default Map;