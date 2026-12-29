import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { isValidCoordinatePair } from '../../config/maptiler';
import type { FarmMapProps, FarmMapRef } from './FarmMap.types';

export type { FarmMapProps, FarmMapRef } from './FarmMap.types';

export const FarmMap = forwardRef<FarmMapRef, FarmMapProps>(function FarmMapWeb(
  { styleUrl, initialCenter, initialZoom, onRegionDidChange, onMapError },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const currentStyleRef = useRef<string>(styleUrl);
  const onRegionChangeRef = useRef(onRegionDidChange);
  const onMapErrorRef = useRef(onMapError);

  onRegionChangeRef.current = onRegionDidChange;
  onMapErrorRef.current = onMapError;

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (center: [number, number], zoom: number) => {
        const map = mapRef.current;
        if (map) {
          map.flyTo({ center, zoom, duration: 600 });
        }
      },
    }),
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container,
        style: styleUrl,
        center: initialCenter,
        zoom: initialZoom,
        attributionControl: false,
      });
    } catch {
      onMapErrorRef.current?.();
      return;
    }

    mapRef.current = map;
    currentStyleRef.current = styleUrl;

    const handleMoveEnd = () => {
      if (!map) return;
      const c = map.getCenter();
      const z = map.getZoom();
      if (isValidCoordinatePair(c.lat, c.lng)) {
        onRegionChangeRef.current([c.lng, c.lat], z);
      }
    };

    const handleError = (e: maplibregl.ErrorEvent) => {
      const status = (e?.error as { status?: number } | undefined)?.status;
      if (status === 401 || status === 403 || status === 429) {
        onMapErrorRef.current?.();
      }
    };

    map.on('moveend', handleMoveEnd);
    map.on('error', handleError);

    return () => {
      map?.off('moveend', handleMoveEnd);
      map?.off('error', handleError);
      map?.remove();
      mapRef.current = null;
    };
    // Initial mount only; style and camera updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleUrl || currentStyleRef.current === styleUrl) return;
    currentStyleRef.current = styleUrl;
    map.setStyle(styleUrl);
  }, [styleUrl]);

  return (
    <div
      ref={containerRef}
      data-testid="farm-map-web-canvas"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
      }}
    />
  );
});
