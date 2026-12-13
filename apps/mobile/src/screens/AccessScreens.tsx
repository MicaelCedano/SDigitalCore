import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FlaskConical,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';
import { Button, Card, Row, Screen, useUI } from '../design-system/ui';
import {
  core,
  errorText,
  existingAppUrl,
  parseSession,
} from '../services/native';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';

export function WelcomeScreen() {
  const { s, c } = useUI();
  const { enterDemo } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  return (
    <Screen
      title={'Tu trabajo.\nUna nueva experiencia.'}
      eyebrow="SDigitalCore · Mobile V2"
      subtitle="Una forma más cómoda de consultar tus equipos y organizar el día."
    >
      <View style={{ alignItems: 'center', paddingVertical: 16 }}>
        <View
          style={{
            width: 132,
            height: 132,
            backgroundColor: '#FFFFFF',
            borderRadius: 36,
            padding: 23,
            elevation: 3,
          }}
        >
          <Image
            accessibilityLabel="Logo SDigitalCore"
            source={require('../assets/logo.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
          />
        </View>
      </View>
      <Card>
        <Row
          icon={Smartphone}
          title="Diseñada para tu teléfono"
          subtitle="Navegación cómoda y temas claro y oscuro."
        />
        <Row
          icon={ScanLine}
          title="Del IMEI a la información"
          subtitle="Escanea un código o escribe para consultar."
        />
        <Row
          icon={ShieldCheck}
          title="Tu cuenta de siempre"
          subtitle="Conexión segura con SDigitalCore."
        />
      </Card>
      <View style={{ gap: 12 }}>
        <Button
          testID="enter-demo"
          label="Explorar modo demo"
          icon={FlaskConical}
          onPress={enterDemo}
        />
        <Button
          testID="open-login"
          label="Conectar mi cuenta"
          icon={ArrowRight}
          secondary
          onPress={() => navigation.navigate('Login')}
        />
      </View>
      <Text style={[s.small, { textAlign: 'center' }]}>
        VERSIÓN DE PRUEBA · 2.0.0-preview.4
      </Text>
      <Text style={[s.small, { textAlign: 'center', color: c.muted }]}>
        El modo demo usa datos ficticios y no modifica tu sistema.
      </Text>
    </Screen>
  );
}

export function LoginScreen() {
  const { s, c } = useUI();
  const { connected } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const passwordInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function login() {
    if (busy) return;
    if (!username.trim() || password.length < 6) {
      setError('Escribe tu usuario y una contraseña de al menos 6 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const session = parseSession(await core.login(username, password));
      setPassword('');
      connected(session.user);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={s.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen
        title="Bienvenido de nuevo"
        eyebrow="Tu cuenta SDigitalCore"
        subtitle="Inicia sesión con el usuario y contraseña que ya utilizas."
        back={() => navigation.goBack()}
      >
        <Card>
          <View style={s.icon}>
            <LockKeyhole color={c.primary} size={24} />
          </View>
          <Text style={s.heading}>Conexión con tu sistema</Text>
          <Text style={s.subtitle}>
            En esta primera versión puedes consultar IMEIs y tus notificaciones.
            Las operaciones restantes siguen disponibles en SDigitalCore actual.
          </Text>
        </Card>
        {error ? (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        ) : null}
        <View style={{ gap: 9 }}>
          <Text style={s.label}>Usuario o correo electrónico</Text>
          <TextInput
            testID="username"
            accessibilityLabel="Usuario o correo electrónico"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            placeholder="Tu usuario"
            placeholderTextColor={c.muted}
            editable={!busy}
            style={s.input}
            returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()}
          />
        </View>
        <View style={{ gap: 9 }}>
          <Text style={s.label}>Contraseña</Text>
          <View style={s.row}>
            <TextInput
              testID="password"
              ref={passwordInput}
              accessibilityLabel="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              placeholder="Tu contraseña"
              placeholderTextColor={c.muted}
              editable={!busy}
              style={[s.input, s.flex]}
              onSubmitEditing={() => void login()}
              returnKeyType="go"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                visible ? 'Ocultar contraseña' : 'Mostrar contraseña'
              }
              onPress={() => setVisible(!visible)}
              style={s.icon}
            >
              {visible ? (
                <EyeOff color={c.muted} size={22} />
              ) : (
                <Eye color={c.muted} size={22} />
              )}
            </Pressable>
          </View>
        </View>
        <Button
          testID="login-submit"
          label="Iniciar sesión"
          onPress={() => void login()}
          loading={busy}
          icon={ArrowRight}
        />
        <Button
          label="Recuperar mi contraseña"
          secondary
          onPress={() => {
            void Linking.openURL(existingAppUrl('/recuperar-password')).catch(
              () => setError('No se pudo abrir el navegador.'),
            );
          }}
        />
        <Text style={s.small}>
          La contraseña no se guarda. La sesión permanece cifrada en este
          dispositivo.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}
