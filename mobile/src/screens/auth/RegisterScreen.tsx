import React, { useState } from 'react';
import {
  Alert,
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
import { registerSchema } from '../../utils/validation';

type Props = NativeStackScreenProps<any, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { signUp } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      display_name: '',
      email: '',
      password: '',
      password_confirm: '',
    },
  });

  const onSubmit = async (values: {
    display_name?: string;
    email: string;
    password: string;
    password_confirm: string;
  }) => {
    setServerError(null);
    setLoading(true);
    try {
      await signUp(values);
      showToast('Compte citoyen créé avec succès !', 'success');
      if (Platform.OS === 'web') {
        navigation.navigate('Login');
      } else {
        Alert.alert(
          'Compte créé',
          'Votre compte citoyen a été créé. Vous pouvez maintenant vous connecter.',
          [{ text: 'Se connecter', onPress: () => navigation.navigate('Login') }]
        );
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Impossible de créer le compte.');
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
                <Ionicons name="person-add" size={22} color={colors.navy} />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>
                  Inscription citoyenne
                </Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  Un compte permet de retrouver votre historique et suivre vos dossiers.
                </Text>
              </View>
            </View>

            {serverError ? <ErrorState message={serverError} /> : null}

            <Controller
              control={control}
              name="display_name"
              render={({ field: { onChange, value } }) => (
                <InputField
                  label="Nom d’usage (facultatif)"
                  value={value}
                  onChangeText={onChange}
                  placeholder="Ex. Salma B."
                  autoComplete="name"
                  error={errors.display_name?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <InputField
                  label="Courriel *"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="none"
                  autoComplete="email"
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
                <PasswordInput
                  label="Mot de passe (8 car. min.) *"
                  value={value}
                  onChangeText={onChange}
                  showStrengthMeter
                  autoComplete="new-password"
                  textContentType="newPassword"
                  error={errors.password?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password_confirm"
              render={({ field: { onChange, value } }) => (
                <PasswordInput
                  label="Confirmer le mot de passe *"
                  value={value}
                  onChangeText={onChange}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  error={errors.password_confirm?.message}
                />
              )}
            />

            <PrimaryButton
              title="Créer mon compte"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              icon={<Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />}
            />

            <SecondaryButton
              title="Déjà inscrit ? Se connecter"
              onPress={() => navigation.navigate('Login')}
              style={styles.backBtn}
            />
          </Card>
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
  backBtn: {
    marginTop: spacing.md,
  },
});
