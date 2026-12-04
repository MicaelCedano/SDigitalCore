/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  BriefcaseBusiness,
  Grid2X2,
  House,
  Search,
  Wallet,
} from 'lucide-react-native';
import { AppProvider, useApp } from './src/state/AppContext';
import { useUI } from './src/design-system/ui';
import { WelcomeScreen, LoginScreen } from './src/screens/AccessScreens';
import { HomeScreen, WorkScreen } from './src/screens/HomeScreens';
import { SearchScreen, DetailScreen } from './src/screens/SearchScreens';
import { ReviewScreen } from './src/screens/ReviewScreen';
import { QcDeviceScreen } from './src/screens/QcScreens';
import {
  MoreScreen,
  NotificationsScreen,
} from './src/screens/MoreScreens';
import { WorkspaceList, WorkspaceModuleScreen, WorkspaceDetailScreen } from './src/screens/WorkspaceScreens';
import { WarehouseOperationalScreen } from './src/screens/WarehouseScreens';
import type { RootRoutes, TabRoutes } from './src/navigation/types';

const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator<TabRoutes>();
const icons = {
  Inicio: House,
  Trabajo: BriefcaseBusiness,
  Buscar: Search,
  Wallet,
  Más: Grid2X2,
};

function WalletScreen() { return <WorkspaceList moduleKey="wallet" />; }

function MainTabs() {
  const { c } = useUI();
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ color, size }) => {
          const Icon = icons[route.name];
          return <Icon color={color} size={size - 1} />;
        },
      })}
    >
      <Tabs.Screen name="Inicio" component={HomeScreen} />
      <Tabs.Screen name="Trabajo" component={WorkScreen} />
      <Tabs.Screen name="Buscar" component={SearchScreen} />
      <Tabs.Screen name="Wallet" component={WalletScreen} />
      <Tabs.Screen name="Más" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

function Navigation() {
  const { mode, user, loading, dark } = useApp();
  const { c, s } = useUI();
  const base = dark ? DarkTheme : DefaultTheme;
  if (loading)
    return (
      <View
        style={[s.screen, { justifyContent: 'center', alignItems: 'center' }]}
      >
        <ActivityIndicator size="large" color={c.primary} />
      </View>
    );
  return (
    <>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <NavigationContainer
        theme={{
          ...base,
          colors: {
            ...base.colors,
            primary: c.primary,
            background: c.background,
            card: c.surface,
            text: c.text,
            border: c.border,
          },
        }}
      >
        <Stack.Navigator
          key={`${mode ?? 'welcome'}-${user?.id ?? ''}`}
          screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >
          {mode ? (
            <>
              <Stack.Screen name="Tabs" component={MainTabs} />
              <Stack.Screen name="Review" component={ReviewScreen} />
              <Stack.Screen name="QcDevice" component={QcDeviceScreen} />
              <Stack.Screen name="Detail" component={DetailScreen} />
              <Stack.Screen name="Module" component={WorkspaceModuleScreen} />
              <Stack.Screen name="WorkspaceDetail" component={WorkspaceDetailScreen} />
              <Stack.Screen name="Warehouse" component={WarehouseOperationalScreen} />
              <Stack.Screen
                name="Notifications"
                component={NotificationsScreen}
              />
            </>
          ) : (
            <>
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Navigation />
      </AppProvider>
    </SafeAreaProvider>
  );
}
