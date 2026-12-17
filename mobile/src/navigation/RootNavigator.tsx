import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { LoadingState } from '../components';
import { useAuth } from '../contexts/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ProfileScreen } from '../screens/auth/ProfileScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { GuestTrackingScreen } from '../screens/citizen/GuestTrackingScreen';
import { HomeScreen } from '../screens/citizen/HomeScreen';
import { IncidentDetailScreen } from '../screens/citizen/IncidentDetailScreen';
import { IncidentHistoryScreen } from '../screens/citizen/IncidentHistoryScreen';
import { ReportStep1CapacityCategoryScreen } from '../screens/citizen/ReportStep1CapacityCategoryScreen';
import { ReportStep2DetailsScreen } from '../screens/citizen/ReportStep2DetailsScreen';
import { ReportStep3LocationScreen } from '../screens/citizen/ReportStep3LocationScreen';
import { ReportStep4ReviewSubmitScreen } from '../screens/citizen/ReportStep4ReviewSubmitScreen';
import { CoordinatorDashboardScreen } from '../screens/coordinator/CoordinatorDashboardScreen';
import { CoordinatorIncidentDetailScreen } from '../screens/coordinator/CoordinatorIncidentDetailScreen';
import { CoordinatorIncidentsScreen } from '../screens/coordinator/CoordinatorIncidentsScreen';
import { ContactsDirectoryScreen } from '../screens/shared/ContactsDirectoryScreen';
import { ManualShareScreen } from '../screens/shared/ManualShareScreen';
import { NotificationsScreen } from '../screens/shared/NotificationsScreen';
import { TeamDashboardScreen } from '../screens/team/TeamDashboardScreen';
import { TeamMissionDetailScreen } from '../screens/team/TeamMissionDetailScreen';
import { colors } from '../theme';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootStackParamList>();

const defaultHeaderOptions = {
  headerStyle: { backgroundColor: colors.navy },
  headerTintColor: colors.textOnDark,
  headerTitleStyle: { fontWeight: '700' as const },
};

function CitizenTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...defaultHeaderOptions,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const map: Record<string, keyof typeof Ionicons.glyphMap> = {
            PublicHome: 'home-outline',
            IncidentHistory: 'list-outline',
            Notifications: 'notifications-outline',
            Profile: 'person-outline',
          };
          return <Ionicons name={map[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="PublicHome" component={HomeScreen} options={{ title: 'Accueil' }} />
      <Tab.Screen
        name="IncidentHistory"
        component={IncidentHistoryScreen}
        options={{ title: 'Historique' }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Avis' }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
}

function CoordinatorTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...defaultHeaderOptions,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const map: Record<string, keyof typeof Ionicons.glyphMap> = {
            CoordinatorDashboard: 'stats-chart-outline',
            CoordinatorIncidents: 'map-outline',
            Notifications: 'notifications-outline',
            Profile: 'person-outline',
          };
          return <Ionicons name={map[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="CoordinatorDashboard"
        component={CoordinatorDashboardScreen}
        options={{ title: 'Tableau de bord' }}
      />
      <Tab.Screen
        name="CoordinatorIncidents"
        component={CoordinatorIncidentsScreen}
        options={{ title: 'Dossiers & Carte' }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Avis' }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
}

function TeamTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...defaultHeaderOptions,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const map: Record<string, keyof typeof Ionicons.glyphMap> = {
            TeamDashboard: 'shield-outline',
            Notifications: 'notifications-outline',
            Profile: 'person-outline',
          };
          return <Ionicons name={map[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="TeamDashboard"
        component={TeamDashboardScreen}
        options={{ title: 'Mes missions' }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Avis' }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingState message="Ouverture sécurisée de RescueNet..." />;
  }

  return (
    <NavigationContainer>
      {!user ? (
        <Stack.Navigator screenOptions={defaultHeaderOptions} initialRouteName="PublicHome">
          <Stack.Screen
            name="PublicHome"
            component={HomeScreen}
            options={{ title: 'RescueNet — Accueil' }}
          />
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ title: 'Connexion' }}
          />
          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ title: 'Inscription' }}
          />
          <Stack.Screen
            name="ReportStep1"
            component={ReportStep1CapacityCategoryScreen}
            options={{ title: 'Signaler — Qualité' }}
          />
          <Stack.Screen
            name="ReportStep2"
            component={ReportStep2DetailsScreen}
            options={{ title: 'Signaler — Détails' }}
          />
          <Stack.Screen
            name="ReportStep3"
            component={ReportStep3LocationScreen}
            options={{ title: 'Signaler — Lieu' }}
          />
          <Stack.Screen
            name="ReportStep4"
            component={ReportStep4ReviewSubmitScreen}
            options={{ title: 'Signaler — Envoi' }}
          />
          <Stack.Screen
            name="GuestTracking"
            component={GuestTrackingScreen}
            options={{ title: 'Suivi invité' }}
          />
          <Stack.Screen
            name="ContactsDirectory"
            component={ContactsDirectoryScreen}
            options={{ title: 'Annuaire & Secours' }}
          />
          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ title: 'Paramètres serveur' }}
          />
        </Stack.Navigator>
      ) : user.role === 'coordinator' ? (
        <Stack.Navigator screenOptions={defaultHeaderOptions}>
          <Stack.Screen
            name="CoordinatorRoot"
            component={CoordinatorTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="CoordinatorIncidents"
            component={CoordinatorIncidentsScreen}
            options={{ title: 'Dossiers & Carte' }}
          />
          <Stack.Screen
            name="CoordinatorIncidentDetail"
            component={CoordinatorIncidentDetailScreen}
            options={{ title: 'Dossier de coordination' }}
          />
          <Stack.Screen
            name="IncidentDetail"
            component={CoordinatorIncidentDetailScreen}
            options={{ title: 'Dossier de coordination' }}
          />
          <Stack.Screen
            name="ContactsDirectory"
            component={ContactsDirectoryScreen}
            options={{ title: 'Annuaire' }}
          />
        </Stack.Navigator>
      ) : user.role === 'team' ? (
        <Stack.Navigator screenOptions={defaultHeaderOptions}>
          <Stack.Screen
            name="TeamRoot"
            component={TeamTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="TeamMissionDetail"
            component={TeamMissionDetailScreen}
            options={{ title: 'Détail de la mission' }}
          />
        </Stack.Navigator>
      ) : user.role === 'admin' ? (
        <Stack.Navigator screenOptions={defaultHeaderOptions}>
          <Stack.Screen
            name="CoordinatorDashboard"
            component={CoordinatorDashboardScreen}
            options={{ title: 'Statistiques agrégées (Admin)' }}
          />
          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ title: 'Profil administrateur' }}
          />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator screenOptions={defaultHeaderOptions}>
          <Stack.Screen
            name="CitizenRoot"
            component={CitizenTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ReportStep1"
            component={ReportStep1CapacityCategoryScreen}
            options={{ title: 'Signaler — Qualité' }}
          />
          <Stack.Screen
            name="ReportStep2"
            component={ReportStep2DetailsScreen}
            options={{ title: 'Signaler — Détails' }}
          />
          <Stack.Screen
            name="ReportStep3"
            component={ReportStep3LocationScreen}
            options={{ title: 'Signaler — Lieu' }}
          />
          <Stack.Screen
            name="ReportStep4"
            component={ReportStep4ReviewSubmitScreen}
            options={{ title: 'Signaler — Envoi' }}
          />
          <Stack.Screen
            name="IncidentDetail"
            component={IncidentDetailScreen}
            options={{ title: 'Dossier d’incident' }}
          />
          <Stack.Screen
            name="ManualShare"
            component={ManualShareScreen}
            options={{ title: 'Partage manuel' }}
          />
          <Stack.Screen
            name="ContactsDirectory"
            component={ContactsDirectoryScreen}
            options={{ title: 'Annuaire & Secours' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
