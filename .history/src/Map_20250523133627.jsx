import React, { useEffect, useRef, useState } from 'react'; // Added React import
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';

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
  const [viewMode, setViewMode] = useState('map'); // 'map' for plain view, 'satellite' for satellite view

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

  // Toggle between Map View and Satellite View
  const toggleViewMode = () => {
    setViewMode((prevMode) => (prevMode === 'map' ? 'satellite' : 'map'));
  };

  return (
    <ErrorBoundary>
      <div style={{ position: 'relative' }}>
        <MapContainer
          center={[22.5937, 78.9629]} // Center of India
          zoom={5}
          style={{ height: '400px', width: '800px' }} // Reduced size
          zoomControl={true}
          whenCreated={(map) => {
            mapRef.current = map;
            console.log('Map initialized with center and zoom:', map.getCenter(), map.getZoom());

            // Add custom control for toggle button
            const CustomControl = L.Control.extend({
              onAdd: () => {
                const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-custom');
                container.innerHTML = `<button class="toggle-view-btn">${
                  viewMode === 'map' ? 'Satellite View' : 'Map View'
                }</button>`;
                container.onclick = () => {
                  toggleViewMode();
                  container.querySelector('button').innerText =
                    viewMode === 'map' ? 'Map View' : 'Satellite View';
                };
                return container;
              },
            });

            new CustomControl({ position: 'topright' }).addTo(map);
          }}
        >
          {/* Tile Layer for Satellite View */}
          {viewMode === 'satellite' && (
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution='© <a href="https://www.esri.com/">Esri</a> contributors'
            />
          )}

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

          {/* State labels */}
          {validFeatures.map((feature, index) => {
            const stateName = feature.properties.name || 'Unknown';
            const centroid = getCentroid(feature);

            return (
              <Marker
                key={index}
                position={centroid}
                icon={L.divIcon({
                  className: 'state-label',
                  html: `<div>${stateName}</div>`,
                  iconSize: [100, 20],
                  iconAnchor: [50, 10],
                })}
              />
            );
          })}

          {/* Project markers with tooltips */}
          {projects.map((project, index) => (
            <CircleMarker
              key={index}
              center={[project.lat, project.lng]}
              radius={5}
              color="red"
              fillColor="red"
              fillOpacity={0.8}
              eventHandlers={{
                click: () => {
                  // Future: Open modal with project details
                  console.log(`Clicked project: ${project.name}`);
                },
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

        {/* CSS for styling the toggle button and state labels */}
        <style>
          {`
            .leaflet-control-custom {
              background-color: #fff;
              border-radius: 4px;
              box-shadow: 0 1px 5px rgba(0, 0, 0, 0.4);
            }

            .toggle-view-btn {
              background-color: #0078A8;
              color: white;
              border: none;
              padding: 5px 10px;
              font-size: 12px;
              font-weight: bold;
              cursor: pointer;
              border-radius: 4px;
              transition: background-color 0.3s;
            }

            .toggle-view-btn:hover {
              background-color: #005d82;
            }

            .state-label {
              background: none !important;
              border: none !important;
              font-size: 12px;
              font-weight: bold;
              color: #333;
              text-align: center;
              text-shadow: 1px 1px 1px rgba(255, 255, 255, 0.8);
            }

            .state-label div {
              white-space: nowrap;
            }
          `}
        </style>
      </div>
    </ErrorBoundary>
  );
}

export default Map;