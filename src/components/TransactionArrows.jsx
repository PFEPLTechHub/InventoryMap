import React, { useMemo } from 'react';
import { Polyline, Tooltip } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import './TransactionArrows.css';

const normalizeKey = (value) => {
  if (value === undefined || value === null) return null;
  return String(value).trim().toLowerCase() || null;
};

const expandCandidates = (value) => {
  if (!value) return [];
  const raw = String(value);
  const parts = raw
    .split(/->|→|–|-|to|,/i)
    .map((segment) => segment.trim())
    .filter(Boolean);

  return [raw.trim(), ...parts];
};

const buildCandidateKeys = (values) => {
  const keys = new Set();
  values.forEach((value) => {
    expandCandidates(value).forEach((candidate) => {
      const key = normalizeKey(candidate);
      if (key) {
        keys.add(key);
      }
    });
  });
  return Array.from(keys);
};

const findProject = (candidates, projectLookup, projects) => {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const direct = projectLookup.get(candidate);
    if (direct) {
      return direct;
    }

    const candidateLower = candidate.toLowerCase();
    const partial = projects.find((project) => {
      const namesToCheck = [
        project.name,
        project.projectName,
        project.displayCity,
        project.city,
        project.state,
      ].map((value) => (value ? String(value).toLowerCase() : ''));

      return namesToCheck.some((value) => value && (value.includes(candidateLower) || candidateLower.includes(value)));
    });

    if (partial) {
      return partial;
    }
  }

  return null;
};

const TransactionArrows = ({ projects, transactions }) => {
  const navigate = useNavigate();

  // Create arrow markers for each transaction
  const arrows = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return [];
    }

    const arrowsAccumulator = [];
    const processedConnections = new Set();

    const projectLookup = new Map();

    projects.forEach((project) => {
      const candidates = new Set([
        project.name,
        project.projectName,
        project.displayCity,
        project.city,
        project.state,
      ]);

      candidates.forEach((candidate) => {
        const key = normalizeKey(candidate);
        if (key) {
          if (!projectLookup.has(key)) {
            projectLookup.set(key, project);
          }
        }
      });
    });

    transactions.forEach((transaction) => {
      const sourceCandidates = buildCandidateKeys([
        transaction.sourceName,
        transaction.source,
      ]);
      const destinationCandidates = buildCandidateKeys([
        transaction.destinationName,
        transaction.destination,
      ]);

      const sourceProject = findProject(sourceCandidates, projectLookup, projects);
      const destProject = findProject(destinationCandidates, projectLookup, projects);

      if (!sourceProject || !destProject) {
        console.debug('[TransactionArrows] Skipping transaction: unable to match projects', {
          id: transaction.id,
          source: transaction.source,
          sourceCandidates,
          destination: transaction.destination,
          destinationCandidates,
          projectNames: projects.map((p) => p.name),
        });
        return;
      }

      const connectionKey = `${sourceProject.name}-${destProject.name}`;
      const reverseKey = `${destProject.name}-${sourceProject.name}`;

      const isBidirectional =
        (sourceProject.name === 'Mumbai' && destProject.name === 'Bangalore') ||
        (sourceProject.name === 'Bangalore' && destProject.name === 'Mumbai');

      if (processedConnections.has(connectionKey)) {
        return;
      }

      if (!isBidirectional && processedConnections.has(reverseKey)) {
        return;
      }

      processedConnections.add(connectionKey);

      const startLat = Number(sourceProject.lat);
      const startLng = Number(sourceProject.lng);
      const endLat = Number(destProject.lat);
      const endLng = Number(destProject.lng);

      if ([startLat, startLng, endLat, endLng].some((value) => Number.isNaN(value))) {
        return;
      }

      const midLat = (startLat + endLat) / 2;
      const midLng = (startLng + endLng) / 2;
      const dx = endLng - startLng;
      const dy = endLat - startLat;
      const distance = Math.sqrt(dx * dx + dy * dy) || 1;
      const offset = distance * 0.2;

      const controlLat = midLat + (offset * dy) / distance;
      const controlLng = midLng - (offset * dx) / distance;

      const points = [];
      for (let t = 0; t <= 1; t += 0.1) {
        const x = (1 - t) * (1 - t) * startLng + 2 * (1 - t) * t * controlLng + t * t * endLng;
        const y = (1 - t) * (1 - t) * startLat + 2 * (1 - t) * t * controlLat + t * t * endLat;
        points.push([y, x]);
      }

      const itemsCount = Array.isArray(transaction.items)
        ? transaction.items.length
        : Number(transaction.itemsCount || 0);

      // Determine if transaction is completed
      const status = (transaction.status || '').toLowerCase();
      const isCompleted = status === 'completed' || status === 'approved' || transaction.statusCode === 1;

      arrowsAccumulator.push({
        id: `${transaction.id}-${connectionKey}`,
        path: points,
        source: sourceProject.name || transaction.source,
        destination: destProject.name || transaction.destination,
        itemsCount,
        transactionId: transaction.id,
        senderName: transaction.senderName || transaction.sender || null,
        receiverName: transaction.receiverName || transaction.receiver || null,
        status: transaction.status || null,
        isCompleted,
      });
    });

    return arrowsAccumulator;
  }, [projects, transactions]);

  const handleArrowClick = (transactionId) => {
    navigate(`/transaction/${transactionId}`);
  };

  return (
    <>
      {arrows.map(arrow => {
        const arrowColor = arrow.isCompleted ? '#28a745' : '#ff0000'; // Green for completed, Red for in-progress
        return (
          <Polyline
            key={arrow.id}
            positions={arrow.path}
            color={arrowColor}
            weight={4}
            opacity={0.8}
            dashArray="5, 10"
            className="transaction-arrow"
            interactive={true}
            bubblingMouseEvents={true}
            eventHandlers={{
              click: (e) => {
                e.originalEvent.stopPropagation();
                handleArrowClick(arrow.transactionId);
              },
              mouseover: (e) => {
                const layer = e.target;
                layer.setStyle({
                  weight: 6,
                  opacity: 1,
                  dashArray: "3, 6"
                });
              },
              mouseout: (e) => {
                const layer = e.target;
                layer.setStyle({
                  weight: 4,
                  opacity: 0.8,
                  dashArray: "5, 10"
                });
              }
            }}
          >
          <Tooltip 
            className="transaction-tooltip"
            sticky={true}
            permanent={false}
            direction="top"
            offset={[0, -10]}
            interactive={false}
          >
            <div>
              <strong>From:</strong> {arrow.source}<br />
              <strong>To:</strong> {arrow.destination}<br />
              {arrow.senderName && (
                <>
                  <strong>Sender:</strong> {arrow.senderName}<br />
                </>
              )}
              {arrow.receiverName && (
                <>
                  <strong>Receiver:</strong> {arrow.receiverName}<br />
                </>
              )}
              {arrow.status && (
                <>
                  <strong>Status:</strong> {arrow.status}<br />
                </>
              )}
              <strong>Items:</strong> {arrow.itemsCount}
            </div>
          </Tooltip>
        </Polyline>
        );
      })}
    </>
  );
};

export default TransactionArrows; 