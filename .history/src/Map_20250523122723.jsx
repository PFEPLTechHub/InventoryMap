import { useEffect, useRef } from 'react';
import { MapContainer, GeoJSON, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';

function Map({ projects }) {
  const mapRef = useRef();

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0, // No fill
  };

  // Handle state click (placeholder for zooming functionality)
  const onEachState = (feature, layer) => {
    // Log properties to confirm the correct field name for the state
    console.log('Feature properties:', feature.properties);

    // Use the 'name' property (renamed in Mapshaper)
    const stateName = feature.properties.name || 'Unknown';

    layer.on({
      click: () => {
        // Future: Zoom to state bounds and show cities
        console.log(`Clicked state: ${stateName}`);
      },
    });
  };

  // Fit map bounds to GeoJSON data
  useEffect(() => {
    if (mapRef.current && statesGeoJSON.features.length > 0) {
      const bounds = L.geoJSON(statesGeoJSON).getBounds();
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
      console.log('GeoJSON bounds:', bounds); // Debug: Confirm bounds
    } else {
      console.log('No GeoJSON features found'); // Debug: If GeoJSON is empty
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

  return (
    <MapContainer
      style={{ height: '600px', width: '100%' }}
      zoomControl={true}
      whenCreated={(map) => { mapRef.current = map; }}
    >
      {/* State outlines */}
      <GeoJSON
        data={statesGeoJSON}
        style={stateStyle}
        onEachFeature={onEachState}
        eventHandlers={{
          add: () => console.log('GeoJSON layer added'), // Debug: Confirm layer rendering
        }}
      />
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