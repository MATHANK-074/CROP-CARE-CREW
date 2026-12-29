import React, {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type {
  PlotBoundaryMapProps,
  PlotBoundaryMapRef,
} from './PlotBoundaryMap.d';

interface MapLibreNativeModule {
  Map: React.ComponentType<Record<string, unknown>>;
  Camera: React.ComponentType<Record<string, unknown>>;
  ShapeSource?: React.ComponentType<Record<string, unknown>>;
  FillLayer?: React.ComponentType<Record<string, unknown>>;
  LineLayer?: React.ComponentType<Record<string, unknown>>;
  CircleLayer?: React.ComponentType<Record<string, unknown>>;
}

function loadMapLibreNative(): MapLibreNativeModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@maplibre/maplibre-react-native') as MapLibreNativeModule;
    if (mod && mod.Map && mod.Camera) return mod;
    return null;
  } catch {
    return null;
  }
}

export const PlotBoundaryMap = forwardRef<
  PlotBoundaryMapRef,
  PlotBoundaryMapProps
>(function PlotBoundaryMapNative(
  {
    styleUrl,
    initialCenter,
    initialZoom = 16,
    plots,
    draftVertices,
    isDrawing,
    onAddVertex,
    onMapError,
  },
  ref
) {
  const mapLibre = useMemo(() => loadMapLibreNative(), []);
  const cameraRef = useRef<{
    setCamera?: (opts: Record<string, unknown>) => void;
    flyTo?: (center: [number, number], duration?: number) => void;
  } | null>(null);
  const zoomRef = useRef(initialZoom);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        zoomRef.current = Math.min(20, zoomRef.current + 1);
        cameraRef.current?.setCamera?.({
          zoomLevel: zoomRef.current,
          animationDuration: 250,
        });
      },
      zoomOut: () => {
        zoomRef.current = Math.max(4, zoomRef.current - 1);
        cameraRef.current?.setCamera?.({
          zoomLevel: zoomRef.current,
          animationDuration: 250,
        });
      },
      flyTo: (center: [number, number], zoom?: number) => {
        if (zoom !== undefined) zoomRef.current = zoom;
        cameraRef.current?.setCamera?.({
          centerCoordinate: center,
          zoomLevel: zoom ?? zoomRef.current,
          animationDuration: 450,
        });
      },
    }),
    []
  );

  const plotsGeoJson = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: plots
        .filter((p) => p.boundary && p.boundary.coordinates?.length)
        .map((p) => ({
          type: 'Feature',
          properties: { plotId: p.plotId, name: p.name },
          geometry: p.boundary,
        })),
    }),
    [plots]
  );

  const draftGeoJson = useMemo(() => {
    const features: Record<string, unknown>[] = draftVertices.map((coord, idx) => ({
      type: 'Feature',
      properties: { idx: idx + 1 },
      geometry: { type: 'Point', coordinates: coord },
    }));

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
  }, [draftVertices]);

  if (!mapLibre || !styleUrl) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackText}>
          Interactive satellite map requires a Development Build on Android.
        </Text>
      </View>
    );
  }

  const { Map, Camera, ShapeSource, FillLayer, LineLayer, CircleLayer } = mapLibre;

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={styleUrl}
      onDidFailLoadingMap={() => onMapError?.()}
      onPress={(e: any) => {
        if (!isDrawing || !onAddVertex) return;
        const coords = e?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          onAddVertex([Number(coords[0]), Number(coords[1])]);
        }
      }}
    >
      <Camera
        ref={cameraRef}
        defaultSettings={{
          centerCoordinate: initialCenter,
          zoomLevel: initialZoom,
        }}
      />
      {ShapeSource && FillLayer && LineLayer ? (
        <ShapeSource id="existing-plots" shape={plotsGeoJson}>
          <FillLayer
            id="existing-plots-fill"
            style={{ fillColor: '#A3D95C', fillOpacity: 0.28 }}
          />
          <LineLayer
            id="existing-plots-line"
            style={{ lineColor: '#164521', lineWidth: 2 }}
          />
        </ShapeSource>
      ) : null}
      {ShapeSource && FillLayer && LineLayer && CircleLayer ? (
        <ShapeSource id="draft-plot" shape={draftGeoJson}>
          <FillLayer
            id="draft-plot-fill"
            style={{ fillColor: '#2E7D32', fillOpacity: 0.3 }}
          />
          <LineLayer
            id="draft-plot-line"
            style={{ lineColor: '#FFFFFF', lineWidth: 2.5 }}
          />
          <CircleLayer
            id="draft-plot-points"
            style={{
              circleRadius: 7,
              circleColor: '#164521',
              circleStrokeWidth: 2.5,
              circleStrokeColor: '#FFFFFF',
            }}
          />
        </ShapeSource>
      ) : null}
    </Map>
  );
});

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#EDF6E5',
  },
  fallbackText: {
    fontSize: 13,
    color: '#142A10',
    textAlign: 'center',
    fontFamily: 'Manrope_500Medium',
  },
});
