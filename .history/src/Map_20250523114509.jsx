import { useEffect } from 'react';
import { MapContainer, GeoJSON, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';

function Map({ projects }) {
  // Center map on India
  const position = [20.5937, 78.9629]; // Approx center of India
  const zoom = 5;

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0, // No fill
  };

  // Handle state click (placeholder for zooming functionality)
  const onEachState = (feature, layer) => {
    layer.on({
      click: () => {
        // Future: Zoom to state bounds and show cities
        console.log(`Clicked state: ${feature.properties.name}`);
      },
    });
  };

  // Fix for Leaflet marker icons in React
  useEffect(() => {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  }, []);

  return (
    <MapContainer
      center={position}
      zoom={zoom}
      style={{ height: '600px', width: '100%' }}
      zoomControl={true}
    >
      {/* State outlines */}
      <GeoJSON data={statesGeoJSON} style={stateStyle} onEachFeature={onEachState} />
      {/* Project markers */}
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
        />
      ))}
    </MapContainer>
  );
}

export default Map;