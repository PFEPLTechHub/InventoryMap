import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';
import projectsData from './data/projects.json';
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

function Map() {
  const mapRef = useRef();
  const geoJsonLayerRef = useRef();
  const mapContainerRef = useRef();
  const contextMenuRef = useRef(); // Ref for the context menu
  const [viewMode, setViewMode] = useState('minimal'); // 'minimal' for Minimalistic Map View, 'osm' for OSM Map View, 'satellite' for Satellite View
  const [previousViewMode, setPreviousViewMode] = useState('minimal'); // Track previous view mode for hover preview
  const [selectedProject, setSelectedProject] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0 }); // State for context menu

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0,
  };

  // Handle state layer
  const onEachState = (feature, layer) => {
    const stateName = feature.properties.name || 'Unknown';

    layer.on({
      click: () => {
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

    // Custom handling for states in eastern India cause they are god forsakenly conjusted :(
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
    setPreviousViewMode(viewMode); // Store current view mode before changing
    setViewMode(mode);
  };

  // Handle fullscreen toggle
  const toggleFullscreen = () => {
    if (!isFullscreen) {
      mapContainerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
        // Adjust map size to fit fullscreen
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }).catch(err => {
        console.error('Error entering fullscreen:', err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
        // Adjust map size back to normal
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }).catch(err => {
        console.error('Error exiting fullscreen:', err);
      });
    }
  };

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        setContextMenu({ visible: false, x: 0, y: 0 }); // Close context menu on exit fullscreen
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      } else {
        setIsFullscreen(true);
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Handle project click
  const handleProjectClick = (project) => {
    setSelectedProject(project);
    setIsModalOpen(true);
    setContextMenu({ visible: false, x: 0, y: 0 }); // Close context menu on project click
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedProject(null);
  };

  // Handle right-click to show context menu in fullscreen mode
  const handleContextMenu = (e) => {
    if (isFullscreen) {
      e.preventDefault();
      const x = e.clientX;
      const y = e.clientY;
      setContextMenu({ visible: true, x, y });
    }
  };

  // Handle click to close context menu (on map)
  const handleMapClick = () => {
    if (contextMenu.visible) {
      setContextMenu({ visible: false, x: 0, y: 0 });
    }
  };

  // Handle hover preview for view modes
  const handleHoverPreview = (mode) => {
    setViewMode(mode); // Temporarily change view mode on hover
  };

  // Handle mouse leave to revert to previous view mode
  const handleHoverLeave = () => {
    setViewMode(previousViewMode); // Revert to previous view mode
  };

  // Handle view mode selection from context menu
  const handleViewModeSelect = (mode) => {
    toggleViewMode(mode); // Set the view mode permanently
    setContextMenu({ visible: false, x: 0, y: 0 }); // Close the context menu
  };

  // Handle clicks outside the context menu to close it
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        contextMenu.visible &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target)
      ) {
        setContextMenu({ visible: false, x: 0, y: 0 });
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [contextMenu.visible]);

  return (
    <ErrorBoundary>
      <div className={`app-container ${isFullscreen ? 'fullscreen-mode' : ''}`}>
        <h1>Inventory Map</h1>
        <div className="main-content">
          <div className="map-section">
            <div
              className="map-container"
              ref={mapContainerRef}
              onContextMenu={handleContextMenu} // Handle right-click
            >
              <MapContainer
                center={[22.5937, 78.9629]} // India's center
                zoom={5}
                style={{ height: '100%', width: '100%' }}
                zoomControl={true}
                attributionControl={false} // Disable Leaflet's built-in attribution control
                whenCreated={(map) => {
                  mapRef.current = map;
                  console.log('Map initialized with center and zoom', map.getCenter(), map.getZoom());
                }}
                onClick={handleMapClick} // Close context menu on map click
              >
                {/* Tile Layer for OSM Map View (OpenStreetMap dataset) */}
                {viewMode === 'osm' && (
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                )}

                {/* Tile Layer for Satellite View */}
                {viewMode === 'satellite' && (
                  <TileLayer
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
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
                  const adjustedPosition = adjustLabelPosition(centroid, stateName, allCentroids, projectsData);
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
                {projectsData.map((project, index) => (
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

              {/* Custom Context Menu for Fullscreen Mode */}
              {contextMenu.visible && (
                <div
                  className="context-menu"
                  ref={contextMenuRef} // Attach ref to context menu
                  style={{
                    top: contextMenu.y,
                    left: contextMenu.x,
                  }}
                >
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleHoverPreview('minimal')}
                    onMouseLeave={handleHoverLeave}
                    onClick={() => handleViewModeSelect('minimal')}
                  >
                    Minimal
                  </div>
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleHoverPreview('osm')}
                    onMouseLeave={handleHoverLeave}
                    onClick={() => handleViewModeSelect('osm')}
                  >
                    OSM
                  </div>
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleHoverPreview('satellite')}
                    onMouseLeave={handleHoverLeave}
                    onClick={() => handleViewModeSelect('satellite')}
                  >
                    Satellite
                  </div>
                </div>
              )}
            </div>

            {/* Toggle Buttons with Icons */}
            <div className="toggle-buttons">
              <button
                onClick={() => toggleViewMode('minimal')}
                className={viewMode === 'minimal' ? 'active-view-btn' : 'view-btn'}
              >
                <img
                  src="https://img.icons8.com/ios-filled/20/ffffff/layers.png"
                  alt="Minimal Icon"
                  className="button-icon"
                />
                <span>Minimal</span>
              </button>
              <button
                onClick={() => toggleViewMode('osm')}
                className={viewMode === 'osm' ? 'active-view-btn' : 'view-btn'}
              >
                <img
                  src="https://img.icons8.com/ios-filled/20/ffffff/map.png"
                  alt="OSM Icon"
                  className="button-icon"
                />
                <span>OSM</span>
              </button>
              <button
                onClick={() => toggleViewMode('satellite')}
                className={viewMode === 'satellite' ? 'active-view-btn' : 'view-btn'}
              >
                <img
                  src="https://img.icons8.com/ios-filled/20/ffffff/satellite-in-orbit.png"
                  alt="Satellite Icon"
                  className="button-icon"
                />
                <span>Satellite</span>
              </button>
              <button
                onClick={toggleFullscreen}
                className="view-btn"
              >
                <img
                  src={
                    isFullscreen
                      ? 'https://img.icons8.com/ios-filled/20/ffffff/exit-full-screen.png'
                      : 'https://img.icons8.com/ios-filled/20/ffffff/full-screen.png'
                  }
                  alt={isFullscreen ? 'Exit Fullscreen Icon' : 'Fullscreen Icon'}
                  className="button-icon"
                />
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </button>
            </div>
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

        {/* Footer with All Attributions */}
        <footer className="footer">
          <div className="attribution">
            <p>
              Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> | Satellite imagery © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> & contributors | Powered by <a href="https://leafletjs.com/" target="_blank" rel="noopener noreferrer">Leaflet</a> | State boundaries by <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a> | Icons by <a href="https://icons8.com" target="_blank" rel="noopener noreferrer">Icons8</a>
            </p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default Map;