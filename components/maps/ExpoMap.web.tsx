import React from 'react';
import { Text, View, type ViewProps } from 'react-native';

type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

type MapViewProps = ViewProps & {
  initialRegion?: Region;
  region?: Region;
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  followsUserLocation?: boolean;
  pitchEnabled?: boolean;
  rotateEnabled?: boolean;
  toolbarEnabled?: boolean;
  onPress?: (e: unknown) => void;
  children?: React.ReactNode;
};

export type MapHandle = {
  animateToRegion: (region: Region, duration?: number) => void;
};

/** Web fallback: native maps are not supported in the browser. */
export const MapView = React.forwardRef<MapHandle, MapViewProps>(({ style, children }, ref) => {
  React.useImperativeHandle(ref, () => ({ animateToRegion: () => {} }));
  return (
    <View style={[{ flex: 1, backgroundColor: '#EFEFF4', justifyContent: 'center', alignItems: 'center' }, style]}>
      <Text style={{ color: '#86868B', fontSize: 14, textAlign: 'center', paddingHorizontal: 24 }}>
        Map view runs in the iOS / Android app. Use the simulator or a device after installing the dev client.
      </Text>
      {children}
    </View>
  );
});
MapView.displayName = 'MapView';

export function Marker({
  children,
}: {
  coordinate: { latitude: number; longitude: number };
  title?: string;
  description?: string;
  draggable?: boolean;
  onDragEnd?: (e: unknown) => void;
  children?: React.ReactNode;
  anchor?: { x: number; y: number };
  tracksViewChanges?: boolean;
}) {
  return <View style={{ position: 'absolute' }}>{children}</View>;
}

export function Polyline(_: {
  coordinates: { latitude: number; longitude: number }[];
  strokeColor?: string;
  strokeWidth?: number;
  lineDashPattern?: number[];
}) {
  return null;
}

export function Circle(_: {
  center: { latitude: number; longitude: number };
  radius: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
}) {
  return null;
}

export const PROVIDER_DEFAULT = undefined;

export default MapView;
