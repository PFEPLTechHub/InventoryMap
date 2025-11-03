import { useEffect, useRef, useState } from 'react';
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip, Marker } from 'react-leaflet';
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

  // Calculate centroid for state labels
  const getCentroid = (feature) => {
    const geoJsonLayer = L.geoJSON(feature);
    const bounds = geoJsonLayer.getBounds();
    const center = bounds.getCenter(); // Approximate centroid
    return [center.lat, center.lng];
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

        {/* State labels */}
        {statesGeoJSON.features &&
          statesGeoJSON.features.map((feature, index) => {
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
  );
}

export default Map;