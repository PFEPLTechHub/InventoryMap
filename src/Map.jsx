import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, GeoJSON, CircleMarker, TileLayer, Tooltip, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import statesGeoJSON from './data/states.json';
import disputedGeoJSON from './data/disputed.json';
import ProjectModal from './components/ProjectModal';
import TransactionArrows from './components/TransactionArrows';
import './styles.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const extractDisplayCity = (rawCity, state) => {
  if (!rawCity) return null;

  const parts = String(rawCity)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  const stateLower = state ? String(state).trim().toLowerCase() : null;
  const filtered = parts.filter((part) => {
    if (!part) return false;
    const lower = part.toLowerCase();
    if (stateLower && lower === stateLower) {
      return false;
    }
    if (/^\d{3,}$/.test(part.replace(/\s+/g, ''))) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return null;
  }

  return filtered[filtered.length - 1];
};

const formatMonthLabel = (monthYear) => {
  const [year, month] = monthYear.split('-');
  const date = new Date(year, parseInt(month) - 1, 1);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
  });
};

const normalizeProjectEntry = (projectData) => {
  if (!projectData) return projectData;

  const latCandidate = projectData.lat ?? projectData.latitude ?? null;
  const lngCandidate = projectData.lng ?? projectData.longitude ?? null;
  const normalizedLat = latCandidate !== null && latCandidate !== undefined ? Number(latCandidate) : null;
  const normalizedLng = lngCandidate !== null && lngCandidate !== undefined ? Number(lngCandidate) : null;

  return {
    ...projectData,
    city: projectData.city ?? null,
    state: projectData.state ?? null,
    lat: Number.isNaN(normalizedLat) ? null : normalizedLat,
    lng: Number.isNaN(normalizedLng) ? null : normalizedLng,
    displayCity: extractDisplayCity(projectData.city, projectData.state),
  };
};

// Simple Error Boundary Component
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError(_error) {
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

function InventoryMap() {
  const mapRef = useRef();
  const geoJsonLayerRef = useRef();
  const mapContainerRef = useRef();
  const contextMenuRef = useRef(); // Ref for the context menu
  const projectDetailsAbortRef = useRef(null);
  const [viewMode, setViewMode] = useState('minimal'); // 'minimal' for Minimalistic Map View, 'osm' for OSM Map View, 'satellite' for Satellite View
  const [previousViewMode, setPreviousViewMode] = useState('minimal'); // Track previous view mode for hover preview
  const [selectedProject, setSelectedProject] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0 }); // State for context menu
  const [showProgress, setShowProgress] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'in-progress', 'completed'
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState(null);
  const [selectedProjectDetails, setSelectedProjectDetails] = useState(null);
  const [projectDetailsLoading, setProjectDetailsLoading] = useState(false);
  const [projectDetailsError, setProjectDetailsError] = useState(null);
  const apiBaseUrl = API_BASE_URL.replace(/\/$/, '');

  const normalizedProjects = useMemo(
    () => projects.map((project) => normalizeProjectEntry(project)),
    [projects]
  );

  // Filter transactions by status
  const inProgressTransactions = useMemo(() => {
    return transactions.filter(transaction => {
      const status = (transaction.status || '').toLowerCase();
      return status !== 'completed' && status !== 'approved' && transaction.statusCode !== 1;
    });
  }, [transactions]);

  const completedTransactions = useMemo(() => {
    return transactions.filter(transaction => {
      const status = (transaction.status || '').toLowerCase();
      return status === 'completed' || status === 'approved' || transaction.statusCode === 1;
    });
  }, [transactions]);

  // Get available months from completed transactions
  const availableMonths = useMemo(() => {
    const months = new Set();
    completedTransactions.forEach(transaction => {
      if (transaction.date || transaction.completedDate) {
        const dateStr = transaction.completedDate || transaction.date;
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
          const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          months.add(monthYear);
        }
      }
    });
    return Array.from(months).sort().reverse(); // Most recent first
  }, [completedTransactions]);

  // Filter completed transactions by month
  const filteredCompletedTransactions = useMemo(() => {
    if (selectedMonth === 'all') {
      return completedTransactions;
    }
    return completedTransactions.filter(transaction => {
      const dateStr = transaction.completedDate || transaction.date;
      if (!dateStr) return false;
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return false;
      const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      return monthYear === selectedMonth;
    });
  }, [completedTransactions, selectedMonth]);

  // Determine which transactions to display on map based on status filter
  const displayedTransactions = useMemo(() => {
    if (statusFilter === 'in-progress') {
      return inProgressTransactions;
    } else if (statusFilter === 'completed') {
      return filteredCompletedTransactions;
    }
    return []; // 'all' shows no arrows
  }, [statusFilter, inProgressTransactions, filteredCompletedTransactions]);

  // Reset month filter when status changes
  useEffect(() => {
    if (statusFilter !== 'completed') {
      setSelectedMonth('all');
    }
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;

    const loadProjects = async () => {
      setProjectsLoading(true);
      setProjectsError(null);
      try {
        const response = await fetch(`${apiBaseUrl}/api/projects`);
        if (!response.ok) {
          throw new Error('Failed to fetch projects');
        }
        const data = await response.json();
        if (!cancelled) {
          setProjects(data);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Error loading projects:', error);
          setProjectsError(error.message || 'Unable to load projects');
        }
      } finally {
        if (!cancelled) {
          setProjectsLoading(false);
        }
      }
    };

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl]);

  useEffect(() => {
    let cancelled = false;

    const loadTransactions = async () => {
      setTransactionsLoading(true);
      setTransactionsError(null);
      try {
        const response = await fetch(`${apiBaseUrl}/api/transactions`);
        if (!response.ok) {
          throw new Error('Failed to fetch transactions');
        }
        const data = await response.json();
        if (!cancelled) {
          setTransactions(data);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Error loading transactions:', error);
          setTransactionsError(error.message || 'Unable to load transactions');
        }
      } finally {
        if (!cancelled) {
          setTransactionsLoading(false);
        }
      }
    };

    loadTransactions();

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl]);

  // Style for state outlines
  const stateStyle = {
    color: '#333', // Dark gray outline
    weight: 2, // Thin border
    fillOpacity: 0,
  };

  // Style for disputed boundaries
  const disputedStyle = {
    color: '#FFBF00', // Amber color for disputed lines
    weight: 3,
    dashArray: '6, 6',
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
  const validFeatures = useMemo(() => (
    statesGeoJSON.features?.filter((feature) => {
      try {
        const geoJsonLayer = L.geoJSON(feature);
        const bounds = geoJsonLayer.getBounds();
        return bounds.isValid();
      } catch (error) {
        console.warn(`Skipping invalid feature: ${feature.properties.name || 'Unknown'}`, error);
        return false;
      }
    }) || []
  ), []);

  // Get all centroids for label adjustment
  const allCentroids = useMemo(() => validFeatures.map((feature) => ({
    name: feature.properties.name || 'Unknown',
    centroid: getCentroid(feature),
  })), [validFeatures]);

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
  }, [validFeatures]);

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

  // Handle view mode selection and hover preview
  const handleViewMode = (mode, isHover = false) => {
    if (isHover) {
      setViewMode(mode);
    } else {
      setPreviousViewMode(mode);
      toggleViewMode(mode);
      setContextMenu({ visible: false, x: 0, y: 0 });
    }
  };


  // Handle fullscreen toggle
  const toggleFullscreen = () => {
    if (!isFullscreen) {
      if (mapContainerRef.current) {
        mapContainerRef.current.requestFullscreen().then(() => {
          setIsFullscreen(true);
          setPreviousViewMode(viewMode);
          if (mapRef.current) {
            mapRef.current.invalidateSize();
          }
        }).catch(err => {
          console.error('Error entering fullscreen:', err);
        });
      }
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
        setViewMode(previousViewMode);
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
        setContextMenu({ visible: false, x: 0, y: 0 });
        setViewMode(previousViewMode);
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      } else {
        setIsFullscreen(true);
        setPreviousViewMode(viewMode);
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [viewMode, previousViewMode]);

  // Handle project click
  const handleProjectClick = async (project) => {
    if (!project) return;

    if (projectDetailsAbortRef.current) {
      projectDetailsAbortRef.current.abort();
    }

    const controller = new AbortController();
    projectDetailsAbortRef.current = controller;

    setSelectedProject(project);
    setIsModalOpen(true);
    setContextMenu({ visible: false, x: 0, y: 0 });
    setProjectDetailsLoading(true);
    setProjectDetailsError(null);
    setSelectedProjectDetails(null);

    try {
      const response = await fetch(`${apiBaseUrl}/api/projects/${project.id}/details`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error('Failed to load project details');
      }

      const data = await response.json();

      if (!controller.signal.aborted) {
        if (data.project) {
          setSelectedProject((prev) =>
            normalizeProjectEntry({
              ...(prev || {}),
              ...data.project,
            })
          );
        }

        setSelectedProjectDetails({
          inventory: data.inventory || [],
          transactions: data.transactions || [],
          employees: data.employees || [],
        });
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      console.error('Error loading project details:', error);
      setProjectDetailsError(error.message || 'Unable to load project details');
    } finally {
      if (!controller.signal.aborted) {
        setProjectDetailsLoading(false);
        projectDetailsAbortRef.current = null;
      }
    }
  };

  // Handle modal close
  const handleModalClose = () => {
    if (projectDetailsAbortRef.current) {
      projectDetailsAbortRef.current.abort();
      projectDetailsAbortRef.current = null;
    }
    setIsModalOpen(false);
    setSelectedProject(null);
    setSelectedProjectDetails(null);
    setProjectDetailsError(null);
    setProjectDetailsLoading(false);
  };

  // Handle right-click to show context menu in fullscreen mode
  const handleContextMenu = (e) => {
    if (isFullscreen) {
      e.preventDefault();
      e.stopPropagation();
      const x = e.clientX;
      const y = e.clientY;
      setContextMenu({ visible: true, x, y });
    }
  };

  // Handle click to close context menu (on map)
  const handleMapClick = (e) => {
    if (contextMenu.visible) {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({ visible: false, x: 0, y: 0 });
    }
  };

  // Handle clicks outside the context menu to close it
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        contextMenu.visible &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target)
      ) {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({ visible: false, x: 0, y: 0 });
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [contextMenu.visible]);

  // Add global context menu prevention in fullscreen mode
  useEffect(() => {
    if (isFullscreen) {
      const preventDefaultContextMenu = (e) => e.preventDefault();
      document.addEventListener('contextmenu', preventDefaultContextMenu);
      return () => document.removeEventListener('contextmenu', preventDefaultContextMenu);
    }
  }, [isFullscreen]);

  // Render modal based on fullscreen state
  const renderModal = () => {
    if (!selectedProject || !isModalOpen) return null;

    const modalContent = (
      <ProjectModal
        project={selectedProject}
        details={selectedProjectDetails}
        isOpen={isModalOpen}
        onClose={handleModalClose}
        isLoading={projectDetailsLoading}
        error={projectDetailsError}
      />
    );

    // Render inside map container when in fullscreen
    if (isFullscreen) {
      return (
        <div className="modal-wrapper fullscreen-modal">
          {modalContent}
        </div>
      );
    }

    // Render outside when not in fullscreen
    return (
      <div className="modal-wrapper normal-modal">
        {modalContent}
      </div>
    );
  };

  // Add effect to maintain showProgress state during view mode changes
  useEffect(() => {
    if (showProgress && mapRef.current) {
      mapRef.current.invalidateSize();
    }
  }, [viewMode, showProgress]);

  useEffect(() => () => {
    if (projectDetailsAbortRef.current) {
      projectDetailsAbortRef.current.abort();
    }
  }, []);

  return (
    <ErrorBoundary>
      <div className={`app-container ${isFullscreen ? 'fullscreen-mode' : ''}`}>
        <h1>Inventory Map</h1>
        <div className="main-content">
          <div className="map-section">
            <div className="map-container" ref={mapContainerRef} onContextMenu={handleContextMenu}>
              {(projectsLoading || projectsError || (!transactionsLoading && transactionsError)) && (
                <div className="map-status">
                  {projectsLoading && <div className="map-status-message">Loading project data…</div>}
                  {projectsError && <div className="map-status-message error">{projectsError}</div>}
                  {!transactionsLoading && transactionsError && (
                    <div className="map-status-message error">{transactionsError}</div>
                  )}
                </div>
              )}
              <MapContainer
                center={[22.5937, 78.9629]}
                zoom={5}
                style={{ height: '100%', width: '100%' }}
                zoomControl={true}
                attributionControl={false}
                whenCreated={(map) => {
                  mapRef.current = map;
                }}
                onClick={handleMapClick}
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

                {/* Disputed boundaries */}
                {disputedGeoJSON.features && (
                  <GeoJSON
                    data={disputedGeoJSON}
                    style={disputedStyle}
                  />
                )}

                {/* State labels - only render in Minimal and Satellite views */}
                {viewMode !== 'osm' && validFeatures.map((feature, index) => {
                  let stateName = feature.properties.name || 'Unknown';
                  // Shorten the name for Dadra and Nagar Haveli and Daman and Diu
                  if (stateName === 'Dadra and Nagar Haveli and Daman and Diu') {
                    stateName = 'Daman and Diu';
                  }
                  const centroid = getCentroid(feature);
                  const adjustedPosition = adjustLabelPosition(centroid, stateName, allCentroids, normalizedProjects);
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
                {normalizedProjects.map((project) => {
                  if (
                    project.lat === null || project.lat === undefined ||
                    project.lng === null || project.lng === undefined
                  ) {
                    return null;
                  }

                  const lat = Number(project.lat);
                  const lng = Number(project.lng);

                  if (Number.isNaN(lat) || Number.isNaN(lng)) {
                    return null;
                  }

                  return (
                    <CircleMarker
                      key={`${project.id || project.name}-${viewMode}`}
                      center={[lat, lng]}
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
                          <strong>City:</strong> {project.displayCity || project.state || 'Unknown'}
                        </div>
                      </Tooltip>
                    </CircleMarker>
                  );
                })}

                {/* Transaction Arrows */}
                {showProgress && !transactionsLoading && displayedTransactions.length > 0 && (
                  <TransactionArrows
                    projects={normalizedProjects}
                    transactions={displayedTransactions}
                  />
                )}

              </MapContainer>

              {/* Modal inside Fullscreen state so it doesnt get affected by z-index */}
              {isFullscreen && renderModal()}

              {/* Custom Right Click Menu */}
              {contextMenu.visible && (
                <div
                  className="context-menu"
                  ref={contextMenuRef}
                  style={{
                    top: contextMenu.y,
                    left: contextMenu.x,
                  }}
                >
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleViewMode('minimal', true)}
                    onMouseLeave={() => handleViewMode(previousViewMode, true)}
                    onClick={() => handleViewMode('minimal')}
                  >
                    <img
                      src="https://img.icons8.com/ios-filled/20/333333/layers.png"
                      alt="Minimal Icon"
                      className="context-menu-icon"
                    />
                    <span>Minimal</span>
                  </div>
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleViewMode('osm', true)}
                    onMouseLeave={() => handleViewMode(previousViewMode, true)}
                    onClick={() => handleViewMode('osm')}
                  >
                    <img
                      src="https://img.icons8.com/ios-filled/20/333333/map.png"
                      alt="OSM Icon"
                      className="context-menu-icon"
                    />
                    <span>OSM</span>
                  </div>
                  <div
                    className="context-menu-item"
                    onMouseEnter={() => handleViewMode('satellite', true)}
                    onMouseLeave={() => handleViewMode(previousViewMode, true)}
                    onClick={() => handleViewMode('satellite')}
                  >
                    <img
                      src="https://img.icons8.com/ios-filled/20/333333/satellite-in-orbit.png"
                      alt="Satellite Icon"
                      className="context-menu-icon"
                    />
                    <span>Satellite</span>
                  </div>
                </div>
              )}
            </div>

            {/* Toggle Buttons and Legend */}
            <div className="toggle-buttons">
              {/* Legend above buttons */}
              <div className="map-legend">
                <div className="legend-item">
                  <span className="legend-line legend-extended"></span>
                  <span>Extended Boundaries</span>
                </div>
                <div className="legend-item">
                  <span className="legend-line legend-state"></span>
                  <span>State Boundaries</span>
                </div>
                <div className="legend-item">
                  <span className="legend-line legend-progress"></span>
                  <span>Progress</span>
                </div>
                <div className="legend-item">
                  <span className="legend-dot"></span>
                  <span>PFEPL Offices</span>
                </div>
              </div>

              {/* All Buttons in One Row */}
              <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={toggleFullscreen}
                  className={`view-btn ${isFullscreen ? 'active-view-btn' : ''}`}
                >
                  <img
                    src="https://img.icons8.com/ios-filled/20/ffffff/full-screen.png"
                    alt="Fullscreen"
                    className="button-icon"
                  />
                  <span>Fullscreen</span>
                </button>
                <button
                  onClick={() => toggleViewMode('minimal')}
                  className={viewMode === 'minimal' ? 'active-view-btn' : 'view-btn'}
                  onMouseEnter={() => handleViewMode('minimal', true)}
                  onMouseLeave={() => handleViewMode(previousViewMode, true)}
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
                  onMouseEnter={() => handleViewMode('osm', true)}
                  onMouseLeave={() => handleViewMode(previousViewMode, true)}
                >
                  <img
                    src="https://img.icons8.com/ios-filled/20/ffffff/map.png"
                    alt="OSM(OpenStreetMap) Icon"
                    className="button-icon"
                  />
                  <span>OSM</span>
                </button>
                <button
                  onClick={() => toggleViewMode('satellite')}
                  className={viewMode === 'satellite' ? 'active-view-btn' : 'view-btn'}
                  onMouseEnter={() => handleViewMode('satellite', true)}
                  onMouseLeave={() => handleViewMode(previousViewMode, true)}
                >
                  <img
                    src="https://img.icons8.com/ios-filled/20/ffffff/satellite-in-orbit.png"
                    alt="Satellite Icon"
                    className="button-icon"
                  />
                  <span>Satellite</span>
                </button>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setShowProgress(e.target.value !== 'all');
                  }}
                  className="view-btn"
                  style={{
                    padding: '12px 15px',
                    cursor: 'pointer',
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    MozAppearance: 'none',
                    backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'white\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e")',
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'right 10px center',
                    backgroundSize: '20px',
                    paddingRight: '35px',
                  }}
                >
                  <option value="all">Status</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
                {statusFilter === 'completed' && availableMonths.length > 0 && (
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="view-btn"
                    style={{
                      padding: '12px 15px',
                      cursor: 'pointer',
                      appearance: 'none',
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'white\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e")',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 10px center',
                      backgroundSize: '20px',
                      paddingRight: '35px',
                    }}
                  >
                    <option value="all">All Months</option>
                    {availableMonths.map((month) => (
                      <option key={month} value={month}>
                        {formatMonthLabel(month)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Render modal outside when not in fullscreen */}
        {!isFullscreen && renderModal()}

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

export default InventoryMap;