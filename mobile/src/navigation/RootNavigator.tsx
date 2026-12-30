import React, { useMemo } from 'react';
import { TouchableOpacity } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme as NavigationTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { LoadingState } from '../components';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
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
import { HelpFaqScreen } from '../screens/shared/HelpFaqScreen';
import { VoiceAssistantScreen } from '../screens/shared/VoiceAssistantScreen';
import { InsurerDashboardScreen } from '../screens/insurance/InsurerDashboardScreen';
import { TeamDashboardScreen } from '../screens/team/TeamDashboardScreen';
import { TeamMissionDetailScreen } from '../screens/team/TeamMissionDetailScreen';
import { spacing } from '../theme';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootStackParamList>();

function ThemeToggleButton() {
  const { isDark, toggleTheme, colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={toggleTheme}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={{ marginRight: spacing.xs, padding: 6 }}
    >
      <Ionicons
        name={isDark ? 'sunny-outline' : 'moon-outline'}
        size={21}
        color={colors.textOnDark}
      />
    </TouchableOpacity>
  );
}

function useSharedScreenOptions() {
  const { colors, isDark, reducedMotion } = useTheme();

  const headerBg = isDark ? '#0B1220' : colors.navy;

  const stackOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: headerBg },
      headerTintColor: colors.textOnDark,
      headerTitleStyle: { fontWeight: '700' as const },
      headerShadowVisible: false,
      headerRight: () => <ThemeToggleButton />,
      animation: (reducedMotion ? 'none' : 'fade_from_bottom') as 'none' | 'fade_from_bottom',
      contentStyle: { backgroundColor: colors.background },
    }),
    [colors.background, colors.textOnDark, headerBg, reducedMotion]
  );

  const tabOptions = useMemo(
    () => ({
      headerStyle: { backgroundColor: headerBg },
      headerTintColor: colors.textOnDark,
      headerTitleStyle: { fontWeight: '700' as const },
      headerShadowVisible: false,
      headerRight: () => <ThemeToggleButton />,
      tabBarActiveTintColor: isDark ? '#F8FAFC' : colors.navy,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: {
        backgroundColor: colors.surface,
        borderTopColor: colors.borderLight,
        borderTopWidth: 1,
        paddingTop: 4,
      },
      tabBarLabelStyle: {
        fontSize: 11,
        fontWeight: '600' as const,
      },
    }),
    [colors.borderLight, colors.navy, colors.surface, colors.textMuted, colors.textOnDark, headerBg, isDark]
  );

  return { stackOptions, tabOptions };
}

function CitizenTabs() {
  const { tabOptions } = useSharedScreenOptions();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...tabOptions,
        tabBarIcon: ({ color, size, focused }) => {
          const map: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
            PublicHome: ['home', 'home-outline'],
            IncidentHistory: ['list', 'list-outline'],
            Notifications: ['notifications', 'notifications-outline'],
            Profile: ['person', 'person-outline'],
          };
          const [activeIcon, inactiveIcon] = map[route.name] || ['ellipse', 'ellipse-outline'];
          return <Ionicons name={focused ? activeIcon : inactiveIcon} size={size} color={color} />;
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
  const { tabOptions } = useSharedScreenOptions();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...tabOptions,
        tabBarIcon: ({ color, size, focused }) => {
          const map: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
            CoordinatorDashboard: ['stats-chart', 'stats-chart-outline'],
            CoordinatorIncidents: ['map', 'map-outline'],
            Notifications: ['notifications', 'notifications-outline'],
            Profile: ['person', 'person-outline'],
          };
          const [activeIcon, inactiveIcon] = map[route.name] || ['ellipse', 'ellipse-outline'];
          return <Ionicons name={focused ? activeIcon : inactiveIcon} size={size} color={color} />;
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
  const { tabOptions } = useSharedScreenOptions();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...tabOptions,
        tabBarIcon: ({ color, size, focused }) => {
          const map: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
            TeamDashboard: ['shield', 'shield-outline'],
            Notifications: ['notifications', 'notifications-outline'],
            Profile: ['person', 'person-outline'],
          };
          const [activeIcon, inactiveIcon] = map[route.name] || ['ellipse', 'ellipse-outline'];
          return <Ionicons name={focused ? activeIcon : inactiveIcon} size={size} color={color} />;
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
  const { colors, isDark } = useTheme();
  const { stackOptions } = useSharedScreenOptions();

  const navTheme: NavigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.borderLight,
        primary: colors.danger,
      },
    };
  }, [colors, isDark]);

  if (isLoading) {
    return <LoadingState message="Ouverture sécurisée de RescueNet..." />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      {!user ? (
        <Stack.Navigator screenOptions={stackOptions} initialRouteName="PublicHome">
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
          <Stack.Screen name="HelpFaq" component={HelpFaqScreen} options={{ title: 'Aide et FAQ' }} />
          <Stack.Screen
            name="VoiceAssistant"
            component={VoiceAssistantScreen}
            options={{ title: 'Assistant vocal IA (Démo)' }}
          />
          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ title: 'Paramètres' }}
          />
        </Stack.Navigator>
      ) : user.role === 'coordinator' ? (
        <Stack.Navigator screenOptions={stackOptions}>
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
      ) : user.role === 'insurer' ? (
        <Stack.Navigator screenOptions={stackOptions}>
          <Stack.Screen
            name="InsurerDashboard"
            component={InsurerDashboardScreen}
            options={{ title: 'Dossiers d’assurance' }}
          />
          <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
        </Stack.Navigator>
      ) : user.role === 'team' ? (
        <Stack.Navigator screenOptions={stackOptions}>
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
        <Stack.Navigator screenOptions={stackOptions}>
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
        <Stack.Navigator screenOptions={stackOptions}>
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
          <Stack.Screen name="HelpFaq" component={HelpFaqScreen} options={{ title: 'Aide et FAQ' }} />
          <Stack.Screen
            name="VoiceAssistant"
            component={VoiceAssistantScreen}
            options={{ title: 'Assistant vocal IA (Démo)' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
