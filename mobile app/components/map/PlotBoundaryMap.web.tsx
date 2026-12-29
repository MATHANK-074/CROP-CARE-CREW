import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type {
  PlotBoundaryMapProps,
  PlotBoundaryMapRef,
} from './PlotBoundaryMap.d';

// Serve the MapLibre v6 module worker from Expo's static public/ directory
if (typeof window !== 'undefined' && typeof maplibregl.setWorkerUrl === 'function') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
}

function buildDraftFeatureCollection(draftVertices: [number, number][]) {
  const features: any[] = [];
  if (draftVertices.length >= 2) {
    const ring =
      draftVertices.length >= 3
        ? [...draftVertices, draftVertices[0]]
        : draftVertices;
    features.push({
      type: 'Feature',
      properties: { kind: 'draft' },
      geometry:
        draftVertices.length >= 3
          ? { type: 'Polygon', coordinates: [ring] }
          : { type: 'LineString', coordinates: ring },
    });
  }
  return { type: 'FeatureCollection', features };
}

function buildExistingPlotsFeatureCollection(
  plots: PlotBoundaryMapProps['plots']
) {
  return {
    type: 'FeatureCollection',
    features: plots
      .filter((p) => p.boundary && p.boundary.coordinates?.length)
      .map((p) => ({
        type: 'Feature',
        properties: { plotId: p.plotId, name: p.name },
        geometry: p.boundary!,
      })),
  };
}

export const PlotBoundaryMap = forwardRef<
  PlotBoundaryMapRef,
  PlotBoundaryMapProps
>(function PlotBoundaryMapWeb(
  {
    styleUrl,
    initialCenter,
    initialZoom = 16,
    plots,
    draftVertices,
    isDrawing,
    onAddVertex,
    onUpdateVertex,
    onMapError,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const mountCenterRef = useRef(initialCenter);
  const mountZoomRef = useRef(initialZoom);
  const plotsRef = useRef(plots);
  const draftVerticesRef = useRef(draftVertices);
  const isDrawingRef = useRef(isDrawing);
  const onAddVertexRef = useRef(onAddVertex);
  const onUpdateVertexRef = useRef(onUpdateVertex);
  const onMapErrorRef = useRef(onMapError);

  plotsRef.current = plots;
  draftVerticesRef.current = draftVertices;
  isDrawingRef.current = isDrawing;
  onAddVertexRef.current = onAddVertex;
  onUpdateVertexRef.current = onUpdateVertex;
  onMapErrorRef.current = onMapError;

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn({ duration: 250 });
      },
      zoomOut: () => {
        mapRef.current?.zoomOut({ duration: 250 });
      },
      flyTo: (center: [number, number], zoom?: number) => {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          center,
          zoom: zoom ?? map.getZoom(),
          duration: 450,
        });
      },
    }),
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !styleUrl) return;

    const map = new maplibregl.Map({
      container,
      style: styleUrl,
      center: mountCenterRef.current,
      zoom: mountZoomRef.current,
    });
    mapRef.current = map;

    map.on('error', () => {
      onMapErrorRef.current?.();
    });

    map.on('click', (e) => {
      if (!isDrawingRef.current || !onAddVertexRef.current) return;
      onAddVertexRef.current([e.lngLat.lng, e.lngLat.lat]);
    });

    map.on('load', () => {
      if (!map.getSource('existing-plots')) {
        map.addSource('existing-plots', {
          type: 'geojson',
          data: buildExistingPlotsFeatureCollection(plotsRef.current) as any,
        });
        map.addLayer({
          id: 'existing-plots-fill',
          type: 'fill',
          source: 'existing-plots',
          paint: { 'fill-color': '#A3D95C', 'fill-opacity': 0.28 },
        });
        map.addLayer({
          id: 'existing-plots-line',
          type: 'line',
          source: 'existing-plots',
          paint: { 'line-color': '#164521', 'line-width': 2 },
        });
      }

      if (!map.getSource('draft-plot')) {
        map.addSource('draft-plot', {
          type: 'geojson',
          data: buildDraftFeatureCollection(draftVerticesRef.current) as any,
        });
        map.addLayer({
          id: 'draft-plot-fill',
          type: 'fill',
          source: 'draft-plot',
          paint: { 'fill-color': '#2E7D32', 'fill-opacity': 0.3 },
        });
        map.addLayer({
          id: 'draft-plot-line',
          type: 'line',
          source: 'draft-plot',
          paint: { 'line-color': '#FFFFFF', 'line-width': 2.5 },
        });
      }
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [styleUrl]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('existing-plots') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (src) {
      src.setData(buildExistingPlotsFeatureCollection(plots) as any);
    }
  }, [plots]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const src = map.getSource('draft-plot') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (src) {
      src.setData(buildDraftFeatureCollection(draftVertices) as any);
    }

    // Sync numbered draggable corner markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = draftVertices.map((coord, idx) => {
      const el = document.createElement('div');
      el.textContent = String(idx + 1);
      el.style.width = '26px';
      el.style.height = '26px';
      el.style.borderRadius = '13px';
      el.style.backgroundColor = '#164521';
      el.style.color = '#FFFFFF';
      el.style.border = '2.5px solid #FFFFFF';
      el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.35)';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.fontSize = '12px';
      el.style.fontWeight = '700';
      el.style.cursor = isDrawing ? 'grab' : 'default';
      el.style.userSelect = 'none';

      // Prevent marker click from adding an overlapping point
      el.addEventListener('click', (ev) => ev.stopPropagation());

      const marker = new maplibregl.Marker({
        element: el,
        draggable: isDrawing,
      })
        .setLngLat(coord)
        .addTo(map);

      if (isDrawing) {
        marker.on('dragend', () => {
          const ll = marker.getLngLat();
          onUpdateVertexRef.current?.(idx, [ll.lng, ll.lat]);
        });
      }

      return marker;
    });
  }, [draftVertices, isDrawing]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        cursor: isDrawing ? 'crosshair' : 'grab',
      }}
    />
  );
});
