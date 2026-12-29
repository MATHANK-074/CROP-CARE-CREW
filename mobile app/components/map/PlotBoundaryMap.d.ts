import type { ForwardRefExoticComponent, RefAttributes } from 'react';
import type { PhysicalPlotRecord } from '../../types/plot';

export interface PlotBoundaryMapRef {
  zoomIn: () => void;
  zoomOut: () => void;
  flyTo: (center: [number, number], zoom?: number) => void;
}

export interface PlotBoundaryMapProps {
  styleUrl: string;
  initialCenter: [number, number];
  initialZoom?: number;
  plots: PhysicalPlotRecord[];
  draftVertices: [number, number][];
  isDrawing: boolean;
  onAddVertex?: (coord: [number, number]) => void;
  onUpdateVertex?: (index: number, coord: [number, number]) => void;
  onMapError?: () => void;
}

export const PlotBoundaryMap: ForwardRefExoticComponent<
  PlotBoundaryMapProps & RefAttributes<PlotBoundaryMapRef>
>;
