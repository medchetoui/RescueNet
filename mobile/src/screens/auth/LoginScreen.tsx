import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  EmergencyCallBar,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { extractApiErrorMessage } from '../../services/api';
import { colors, radii, spacing, typography } from '../../theme';
import { PROTOTYPE_DISCLAIMER } from '../../utils/constants';
import { loginSchema } from '../../utils/validation';

type Props = NativeStackScreenProps<any, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { signIn, sessionExpiredNotice, clearSessionExpiredNotice } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: { email: string; password: string }) => {
    setServerError(null);
    clearSessionExpiredNotice();
    setLoading(true);
    try {
      await signIn(values.email, values.password);
    } catch (err) {
      setServerError(
        extractApiErrorMessage(err, 'Identifiants invalides ou compte indisponible.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <View style={styles.card}>
        <Text style={styles.title}>Connexion RescueNet</Text>
        <Text style={styles.subtitle}>{PROTOTYPE_DISCLAIMER}</Text>

        {sessionExpiredNotice ? (
          <ErrorState message={sessionExpiredNotice} />
        ) : null}
        {serverError ? <ErrorState message={serverError} /> : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, value } }) => (
            <InputField
              label="Courriel"
              value={value}
              onChangeText={onChange}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="prenom.nom@exemple.ma"
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <InputField
              label="Mot de passe"
              value={value}
              onChangeText={onChange}
              secureTextEntry
              placeholder="••••••••"
              error={errors.password?.message}
            />
          )}
        />

        <PrimaryButton
          title="Se connecter"
          onPress={handleSubmit(onSubmit)}
          loading={loading}
        />

        <View style={styles.links}>
          <SecondaryButton
            title="Créer un compte citoyen"
            onPress={() => navigation.navigate('Register')}
          />
          <SecondaryButton
            title="Continuer en invité (Signaler sans compte)"
            tone="danger"
            onPress={() => navigation.navigate('PublicHome')}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  title: {
    ...typography.title,
    color: colors.navy,
  },
  subtitle: {
    ...typography.caption,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  links: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
});
