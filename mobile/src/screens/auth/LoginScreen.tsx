import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  EmergencyCallBar,
  ErrorState,
  InputField,
  PasswordInput,
  PrimaryButton,
  SecondaryButton,
  StaggeredView,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { extractApiErrorMessage } from '../../services/api';
import { radii, spacing, typography } from '../../theme';
import { PROTOTYPE_DISCLAIMER } from '../../utils/constants';
import { loginSchema } from '../../utils/validation';

type Props = NativeStackScreenProps<any, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { signIn, sessionExpiredNotice, clearSessionExpiredNotice } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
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
      showToast('Connexion réussie. Bienvenue sur RescueNet.', 'success');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Identifiants invalides ou compte indisponible.');
      setServerError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
        keyboardShouldPersistTaps="handled"
      >
        <StaggeredView delay={0}>
          <EmergencyCallBar
            onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
          />
        </StaggeredView>

        <StaggeredView delay={70}>
          <Card elevated style={styles.card}>
            <View style={styles.headerRow}>
              <View style={[styles.iconBadge, { backgroundColor: colors.navySoft }]}>
                <Ionicons name="shield-checkmark" size={24} color={colors.navy} />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>
                  Connexion RescueNet
                </Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  Accès sécurisé citoyens, coordinateurs et équipes.
                </Text>
              </View>
            </View>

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
                  autoComplete="email"
                  keyboardType="email-address"
                  placeholder="prenom.nom@exemple.ma"
                  textContentType="username"
                  returnKeyType="next"
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <PasswordInput
                  label="Mot de passe"
                  value={value}
                  onChangeText={onChange}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={() => handleSubmit(onSubmit)()}
                  error={errors.password?.message}
                />
              )}
            />

            <PrimaryButton
              title="Se connecter"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              icon={<Ionicons name="log-in-outline" size={18} color="#FFFFFF" />}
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
          </Card>
        </StaggeredView>

        <StaggeredView delay={140}>
          <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
            {PROTOTYPE_DISCLAIMER}
          </Text>
        </StaggeredView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.lg,
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    marginTop: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
  },
  links: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  disclaimer: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
