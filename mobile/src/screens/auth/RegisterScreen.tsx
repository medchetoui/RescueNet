import React, { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { registerSchema } from '../../utils/validation';

type Props = NativeStackScreenProps<any, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { signUp } = useAuth();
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
      setServerError(extractApiErrorMessage(err, 'Impossible de créer le compte.'));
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
        <Text style={styles.title}>Inscription citoyenne</Text>
        <Text style={styles.subtitle}>
          Un compte permet de retrouver votre historique et suivre vos dossiers.
        </Text>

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
              label="Mot de passe (8 caractères minimum) *"
              value={value}
              onChangeText={onChange}
              secureTextEntry
              error={errors.password?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password_confirm"
          render={({ field: { onChange, value } }) => (
            <InputField
              label="Confirmation du mot de passe *"
              value={value}
              onChangeText={onChange}
              secureTextEntry
              error={errors.password_confirm?.message}
            />
          )}
        />

        <PrimaryButton
          title="Créer mon compte"
          onPress={handleSubmit(onSubmit)}
          loading={loading}
        />

        <SecondaryButton
          title="Déjà inscrit ? Se connecter"
          onPress={() => navigation.navigate('Login')}
          style={styles.backBtn}
        />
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
  backBtn: {
    marginTop: spacing.md,
  },
});
