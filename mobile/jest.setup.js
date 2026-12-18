const mockSecureStoreMap = new Map();
const mockAsyncStoreMap = new Map();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k) => mockSecureStoreMap.get(k) ?? null),
  setItemAsync: jest.fn(async (k, v) => {
    mockSecureStoreMap.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k) => {
    mockSecureStoreMap.delete(k);
  }),
  __clear: () => mockSecureStoreMap.clear(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k) => mockAsyncStoreMap.get(k) ?? null),
  setItem: jest.fn(async (k, v) => {
    mockAsyncStoreMap.set(k, v);
  }),
  removeItem: jest.fn(async (k) => {
    mockAsyncStoreMap.delete(k);
  }),
  __clear: () => mockAsyncStoreMap.clear(),
}));

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (len) => {
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) arr[i] = (i * 17 + 42) % 256;
    return arr;
  }),
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getCurrentPositionAsync: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: false })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  manipulateAsync: jest.fn(async (uri) => ({ uri })),
}));

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockMapView = (props) => React.createElement(View, props, props.children);
  const MockMarker = (props) => React.createElement(View, props, props.children);
  const MockCallout = (props) => React.createElement(View, props, props.children);
  return {
    __esModule: true,
    default: MockMapView,
    Marker: MockMarker,
    Callout: MockCallout,
  };
});

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
}));

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: false })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: jest.fn(() => ({
    prepareToRecordAsync: jest.fn(),
    record: jest.fn(),
    stop: jest.fn(),
    uri: null,
  })),
  useAudioRecorderState: jest.fn(() => ({ isRecording: false })),
  useAudioPlayer: jest.fn(() => ({ play: jest.fn(), seekTo: jest.fn() })),
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props) => React.createElement(Text, null, props.name || 'icon'),
  };
});
