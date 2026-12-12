import React from 'react';
import type { MapViewProps } from '../types.ts';
import { MapViewInner } from './MapViewInner.tsx';

export const MapView: React.FC<MapViewProps> = (props) => {
  return <MapViewInner {...props} />;
};
