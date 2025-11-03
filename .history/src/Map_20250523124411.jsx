import { useEffect, useRef } from 'react';
import { MapContainer, GeoJSON, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';

function Map({ projects }) {
  const mapRef = useRef();
  const geoJsonLayerRef = useRef();

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0, // No fill
  };

  // Handle state click (placeholder for zooming functionality)
  const onEachState = (feature, layer) => {
    // Log properties to confirm the data
    console.log('Feature properties:', feature.properties);

    // Use the 'name' property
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
    if (mapRef.current && statesGeoJSON.features && statesGeoJSON.features.length > 0) {
      try {
        const bounds = L.geoJSON(statesGeoJSON).getBounds();
        if (bounds.isValid()) {
          mapRef.current.fitBounds(bounds, { padding: [50, 50] });
          console.log('GeoJSON bounds:', bounds); // Debug: Confirm bounds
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

  return (
    <MapContainer
      center={[22.5937, 78.9629]} // Fallback center: roughly the center of India
      zoom={5} // Fallback zoom level to show all of India
      style={{ height: '600px', width: '100%' }}
      zoomControl={true}
      whenCreated={(map) => {
        mapRef.current = map;
        console.log('Map initialized with center and zoom:', map.getCenter(), map.getZoom());
      }}
    >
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