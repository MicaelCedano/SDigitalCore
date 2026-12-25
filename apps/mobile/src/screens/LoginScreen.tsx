import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react-native';
import { Button, Card, FONT, useUI } from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { errorText } from '../services/native';
import { useApp } from '../state/AppContext';
import { ORIGIN } from '../config';

export function LoginScreen() {
  const { s, c } = useUI();
  const { login } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const field = [s.input, s.row, { gap: 10, paddingVertical: 0 }];
  const input = { flex: 1, fontFamily: FONT, fontSize: 14, color: c.text, paddingVertical: 10 };
  // Estas dos gestiones se hacen en la web, como el resto de las cuentas.
  const link = (label: string, path: string) => (
    <Text
      accessibilityRole="link"
      onPress={() => void Linking.openURL(`${ORIGIN}${path}`)}
      style={[s.label, { color: c.primary }]}>
      {label}
    </Text>
  );
  async function submit() {
    if (!username.trim() || password.length < 6) {
      setError('Escribe tu usuario y contraseña.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior="padding" style={s.flex}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            s.content,
            { flexGrow: 1, justifyContent: 'center', maxWidth: 440 },
          ]}>
          <View style={s.row}>
            <View style={{ width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <Image
                source={require('../assets/logo.png')}
                accessibilityLabel="SDigitalCore"
                style={{ width: 30, height: 30 }}
              />
            </View>
            <View>
              <Text style={s.heading}>SDigitalCore</Text>
              <Text style={[s.label, { color: c.primary, fontSize: 10 }]}>
                Enterprise Suite
              </Text>
            </View>
          </View>
          <Card style={{ borderRadius: 24, padding: 24 }}>
            <View style={{ gap: 4 }}>
              <Text accessibilityRole="header" style={s.title}>
                Bienvenido
              </Text>
              <Text style={s.subtitle}>
                Ingresa tus credenciales para acceder a la plataforma.
              </Text>
            </View>
            <Text style={[s.label, { color: c.text }]}>
              Usuario o correo electrónico
            </Text>
            <View style={field}>
              <User color={c.faint} size={16} />
              <TextInput
                accessibilityLabel="Usuario"
                placeholder="usuario@empresa.com"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                style={input}
                placeholderTextColor={c.faint}
              />
            </View>
            <View style={s.between}>
              <Text style={[s.label, { color: c.text }]}>Contraseña</Text>
              {link('¿Olvidaste tu contraseña?', '/recuperar-password')}
            </View>
            <View style={field}>
              <Lock color={c.faint} size={16} />
              <TextInput
                accessibilityLabel="Contraseña"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!visible}
                autoCapitalize="none"
                autoComplete="password"
                onSubmitEditing={() => void submit()}
                style={input}
                placeholderTextColor={c.faint}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onPress={() => setVisible(value => !value)}
                hitSlop={12}>
                {visible ? <EyeOff color={c.faint} size={16} /> : <Eye color={c.faint} size={16} />}
              </Pressable>
            </View>
            <ErrorBox message={error} />
            <Button
              label="Iniciar sesión"
              loading={busy}
              onPress={() => void submit()}
            />
            <View style={[s.row, { justifyContent: 'center', gap: 4, flexWrap: 'wrap' }]}>
              <Text style={s.small}>¿No tienes una cuenta?</Text>
              {link('Solicitar acceso', '/solicitar-acceso')}
            </View>
            <View style={{ height: 1, backgroundColor: c.border }} />
            <View style={[s.row, { justifyContent: 'center', gap: 6 }]}>
              <ShieldCheck color={c.success} size={14} />
              <Text style={s.small}>Conexión segura y auditada</Text>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
