import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, useUI } from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { errorText } from '../services/native';
import { useApp } from '../state/AppContext';

export function LoginScreen() {
  const { s, c } = useUI();
  const { login } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Image
              source={require('../assets/logo.png')}
              accessibilityLabel="SDigitalCore"
              style={{ width: 72, height: 72, borderRadius: 16 }}
            />
            <Text accessibilityRole="header" style={s.title}>
              SDigitalCore
            </Text>
            <Text style={[s.label, { color: c.primary }]}>
              Enterprise Suite
            </Text>
          </View>
          <Card>
            <Text style={s.title}>Bienvenido</Text>
            <Text style={s.subtitle}>
              Ingresa tus credenciales para acceder a la plataforma.
            </Text>
            <Text style={s.label}>Usuario o correo electrónico</Text>
            <TextInput
              accessibilityLabel="Usuario"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              style={s.input}
              placeholderTextColor={c.muted}
            />
            <Text style={s.label}>Contraseña</Text>
            <TextInput
              accessibilityLabel="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              onSubmitEditing={() => void submit()}
              style={s.input}
              placeholderTextColor={c.muted}
            />
            <ErrorBox message={error} />
            <Button
              label="Iniciar sesión"
              loading={busy}
              onPress={() => void submit()}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
