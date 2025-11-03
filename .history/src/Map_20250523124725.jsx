import { useEffect, useRef, useState } from 'react';
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';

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

  // Handle state hover and click
  const onEachState = (feature, layer) => {
    const stateName = feature.properties.name || 'Unknown';

    // Add tooltip on hover for state name
    layer.bindTooltip(stateName, {
      permanent: false,
      direction: 'center',
      className: 'state-tooltip',
    });

    layer.on({
      click: () => {
        // Future: Zoom to state bounds and show cities
        console.log(`Clicked state: ${stateName}`);
      },
    });
  };

  // Fit map bounds to GeoJSON data
  useEffect(() => {
    if (mapRef.current && statesGeoJSON.features && statesGeoJSON.features.length > 0) {
      try {
        const bounds = L.geoJSON(statesGeoJSON).getBounds();
        if (bounds.isValid()) {
          mapRef.current.fitBounds(bounds, { padding: [50, 50] });
          console.log('GeoJSON bounds:', bounds);
        } else {
          console.error('Invalid bounds:', bounds);
        }
      } catch (error) {
        console.error('Error calculating GeoJSON bounds:', error);
      }
    } else {
      console.log('No GeoJSON features found or statesGeoJSON is invalid:', statesGeoJSON);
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
    <div style={{ position: 'relative' }}>
      {/* Toggle Button */}
      <button
        onClick={toggleViewMode}
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          zIndex: 1000,
          padding: '5px 10px',
          backgroundColor: '#fff',
          border: '1px solid #ccc',
          borderRadius: '4px',
          cursor: 'pointer',
        }}
      >
        {viewMode === 'map' ? 'Switch to Satellite View' : 'Switch to Map View'}
      </button>

      <MapContainer
        center={[22.5937, 78.9629]} // Center of India
        zoom={5}
        style={{ height: '400px', width: '800px' }} // Reduced size
        zoomControl={true}
        whenCreated={(map) => {
          mapRef.current = map;
          console.log('Map initialized with center and zoom:', map.getCenter(), map.getZoom());
        }}
      >
        {/* Tile Layer for Satellite View */}
        {viewMode === 'satellite' && (
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution='&copy; <a href="https://www.esri.com/">Esri</a> contributors'
          />
        )}

        {/* State outlines */}
        {statesGeoJSON.features && statesGeoJSON.features.length > 0 ? (
          <GeoJSON
            ref={geoJsonLayerRef}
            data={statesGeoJSON}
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
          console.log('GeoJSON data is empty or invalid')
        )}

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

      {/* Optional CSS for styling the state tooltip */}
      <style>
        {`
          .state-tooltip {
            background-color: rgba(255, 255, 255, 0.9);
            border: 1px solid #ccc;
            border-radius: 4px;
            padding: 5px;
            font-size: 12px;
            color: #333;
          }
        `}
      </style>
    </div>
  );
}

export default Map;