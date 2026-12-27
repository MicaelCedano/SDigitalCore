import React, { useCallback, useEffect, useState } from 'react';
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
import { DialogHost } from './src/components/Dialog';
import { Drawer, Sidebar } from './src/components/Sidebar';
import { nav } from './src/navigation/shell';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUI } from './src/design-system/ui';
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

/** La navegación es el menú lateral, como en la web: sin barra inferior. */
function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false }} tabBar={() => null}>
      <Tabs.Screen name="Inicio" component={HomeScreen} />
      <Tabs.Screen name="Pendientes" component={PendingScreen} />
      <Tabs.Screen name="Buscar" component={SearchScreen} />
    </Tabs.Navigator>
  );
}

function QcList({ navigation }: { navigation: { goBack: () => void } }) {
  return <QcListScreen back={() => navigation.goBack()} />;
}

nav.go = (name, params) => {
  if (navigationRef.isReady())
    (navigationRef.navigate as (n: string, p?: object) => void)(name, params);
};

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
  const wide = useWindowDimensions().width >= 720;
  const [current, setCurrent] = useState('Inicio');
  const track = useCallback(() => {
    const route = navigationRef.getCurrentRoute();
    const params = route?.params as { module?: string } | undefined;
    setCurrent(params?.module ?? route?.name ?? 'Inicio');
  }, []);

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
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.background }}>
      {wide && user ? (
        <View style={{ width: 250, borderRightWidth: 1, borderColor: c.border }}>
          <Sidebar current={current} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => {
          consume();
          track();
        }}
        onStateChange={track}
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
              <Stack.Screen name="Pending" component={PendingDetailScreen} />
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
      </View>
      </View>
      {!wide && user ? <Drawer current={current} /> : null}
      <DialogHost />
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
