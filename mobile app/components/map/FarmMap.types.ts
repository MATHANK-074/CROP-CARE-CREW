export interface FarmMapRef {
  flyTo: (center: [number, number], zoom: number) => void;
}

export interface FarmMapProps {
  styleUrl: string;
  initialCenter: [number, number];
  initialZoom: number;
  onRegionDidChange: (center: [number, number], zoom: number) => void;
  onMapError?: () => void;
  onUnsupportedRuntime?: () => void;
}
