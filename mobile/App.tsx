import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext';
import { DraftsProvider } from './src/contexts/DraftsContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DraftsProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </DraftsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
