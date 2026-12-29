import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { isValidCoordinatePair } from '../../config/maptiler';
import type { FarmMapProps, FarmMapRef } from './FarmMap.types';

export type { FarmMapProps, FarmMapRef } from './FarmMap.types';

interface MapLibreNativeModule {
  Map: React.ComponentType<Record<string, unknown>>;
  Camera: React.ComponentType<Record<string, unknown>>;
}

function loadMapLibreNative(): MapLibreNativeModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@maplibre/maplibre-react-native') as MapLibreNativeModule;
    if (mod && mod.Map && mod.Camera) {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

export const FarmMap = forwardRef<FarmMapRef, FarmMapProps>(function FarmMapNative(
  {
    styleUrl,
    initialCenter,
    initialZoom,
    onRegionDidChange,
    onMapError,
    onUnsupportedRuntime,
  },
  ref
) {
  const mapLibre = useMemo(() => loadMapLibreNative(), []);
  const cameraRef = useRef<{ flyTo?: (opts: Record<string, unknown>) => void } | null>(null);

  useEffect(() => {
    if (!mapLibre) {
      onUnsupportedRuntime?.();
    }
  }, [mapLibre, onUnsupportedRuntime]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (center: [number, number], zoom: number) => {
        if (cameraRef.current?.flyTo) {
          cameraRef.current.flyTo({
            center,
            zoom,
            duration: 600,
          });
        }
      },
    }),
    []
  );

  if (!mapLibre) {
    return null;
  }

  const { Map: MapView, Camera } = mapLibre;

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      mapStyle={styleUrl}
      attribution
      logo
      onDidFailLoadingMap={() => onMapError?.()}
      onRegionDidChange={(e: { nativeEvent?: { center?: [number, number]; zoom?: number } }) => {
        const nextCenter = e?.nativeEvent?.center;
        const nextZoom = e?.nativeEvent?.zoom;
        if (
          Array.isArray(nextCenter) &&
          nextCenter.length === 2 &&
          isValidCoordinatePair(nextCenter[1], nextCenter[0])
        ) {
          onRegionDidChange(
            [nextCenter[0], nextCenter[1]],
            typeof nextZoom === 'number' && Number.isFinite(nextZoom) ? nextZoom : initialZoom
          );
        }
      }}
    >
      <Camera
        ref={cameraRef}
        initialViewState={{
          center: initialCenter,
          zoom: initialZoom,
        }}
      />
    </MapView>
  );
});
