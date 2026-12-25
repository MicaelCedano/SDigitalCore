import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  AppState as NativeAppState,
  StatusBar,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ClipboardCheck, Grid2x2, House, Search } from 'lucide-react-native';
import { FONT, useUI } from './src/design-system/ui';
import { AppProvider, useApp } from './src/state/AppContext';
import type { RootRoutes, TabRoutes } from './src/navigation/types';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import {
  PendingDetailScreen,
  PendingScreen,
} from './src/screens/PendingScreens';
import { SearchScreen } from './src/screens/SearchScreen';
import {
  ConsultScreen,
  EntryScreen,
  ModuleScreen,
} from './src/screens/ConsultScreens';
import { QcDeviceScreen, QcListScreen } from './src/screens/QcScreens';
import { AccountScreen } from './src/screens/AccountScreen';
import { listenPush, type Target } from './src/push';
import { native } from './src/native';
import { PENDING_KINDS, type PendingKind } from '../../lib/movil/contract';

const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator<TabRoutes>();
const navigationRef = createNavigationContainerRef<RootRoutes>();

const ICONS = {
  Inicio: House,
  Pendientes: ClipboardCheck,
  Buscar: Search,
  Consultar: Grid2x2,
};

function MainTabs() {
  const { c } = useUI();
  const wide = useWindowDimensions().width >= 720;
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => {
        const Icon = ICONS[route.name];
        return {
          headerShown: false,
          tabBarPosition: wide ? 'left' : 'bottom',
          // En pantallas anchas, riel lateral estrecho con el texto bajo el icono.
          tabBarVariant: wide ? 'material' : 'uikit',
          tabBarLabelPosition: 'below-icon',
          tabBarActiveBackgroundColor: wide ? c.soft : undefined,
          tabBarActiveTintColor: c.primary,
          tabBarInactiveTintColor: c.muted,
          tabBarStyle: {
            backgroundColor: c.surface,
            borderColor: c.border,
          },
          tabBarLabelStyle: { fontFamily: FONT, fontWeight: '600' },
          tabBarIcon: ({ color, size }) => <Icon color={color} size={size} />,
        };
      }}>
      <Tabs.Screen name="Inicio" component={HomeScreen} />
      <Tabs.Screen name="Pendientes" component={PendingScreen} />
      <Tabs.Screen
        name="Buscar"
        component={SearchScreen}
        options={{ title: 'Buscar IMEI' }}
      />
      <Tabs.Screen name="Consultar" component={ConsultScreen} />
    </Tabs.Navigator>
  );
}

function QcList({ navigation }: { navigation: { goBack: () => void } }) {
  return <QcListScreen back={() => navigation.goBack()} />;
}

/** Al tocar un aviso se abre directamente ese pendiente. */
function openTarget(target: Target) {
  const kind = PENDING_KINDS.find(value => value === target.kind) as
    | PendingKind
    | undefined;
  if (kind && navigationRef.isReady())
    navigationRef.navigate('Pending', { kind, id: target.id });
}

function Root() {
  const { c } = useUI();
  const { loading, user, dark, version } = useApp();

  const consume = useCallback(() => {
    if (!user) return;
    void native
      .consumeTarget()
      .then(target => target && openTarget(target))
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    if (!user || !version) return;
    const stop = listenPush(version.versionName, openTarget);
    const subscription = NativeAppState.addEventListener('change', state => {
      if (state === 'active') consume();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, [user, version, consume]);

  if (loading)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.background,
        }}>
        <ActivityIndicator accessibilityLabel="Cargando" color={c.primary} />
      </View>
    );

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <NavigationContainer
        ref={navigationRef}
        onReady={consume}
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
        }}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {user ? (
            <>
              <Stack.Screen name="Tabs" component={MainTabs} />
              <Stack.Screen
                name="Pending"
                component={PendingDetailScreen}
                options={{ headerShown: true, title: 'Detalle' }}
              />
              <Stack.Screen name="Module" component={ModuleScreen} />
              <Stack.Screen name="Entry" component={EntryScreen} />
              <Stack.Screen name="QcList" component={QcList} />
              <Stack.Screen name="QcDevice" component={QcDeviceScreen} />
              <Stack.Screen name="Account" component={AccountScreen} />
            </>
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} />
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
        <Root />
      </AppProvider>
    </SafeAreaProvider>
  );
}
