import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ConfirmationDialog,
  ErrorState,
  InputField,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useDrafts } from '../../contexts/DraftsContext';
import {
  extractApiErrorMessage,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../../services/api';
import { updateMe } from '../../services/authService';
import { colors, radii, spacing, typography } from '../../theme';

export function ProfileScreen() {
  const { user, signOut, refreshProfile } = useAuth();
  const { pendingDraftsCount } = useDrafts();

  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [apiUrlInput, setApiUrlInput] = useState(getApiBaseUrl());

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleSaveProfile = async () => {
    setError(null);
    setSaving(true);
    try {
      const payload: Record<string, string> = { display_name: displayName };
      if (user && email.trim().toLowerCase() !== user.email) {
        payload.email = email.trim();
        payload.current_password = currentPassword;
      }
      if (newPassword) {
        payload.current_password = currentPassword;
        payload.new_password = newPassword;
        payload.new_password_confirm = newPasswordConfirm;
      }
      await updateMe(payload);
      await refreshProfile();
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
      Alert.alert('Profil mis à jour', 'Vos modifications ont été enregistrées.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de mettre à jour le profil.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApiUrl = async () => {
    const saved = await setApiBaseUrl(apiUrlInput);
    setApiUrlInput(saved);
    Alert.alert('Configuration enregistrée', `Serveur API : ${saved}`);
  };

  const performLogout = async () => {
    setShowLogoutConfirm(false);
    await signOut();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {user ? (
        <View style={styles.card}>
          <Text style={styles.title}>Mon profil</Text>
          <View style={styles.roleBox}>
            <Text style={styles.roleText}>Rôle : {user.role_label}</Text>
            {user.zone ? (
              <Text style={styles.meta}>Zone : {user.zone.name}</Text>
            ) : null}
            {user.team ? (
              <Text style={styles.meta}>Équipe : {user.team.name}</Text>
            ) : null}
          </View>

          {error ? <ErrorState message={error} /> : null}

          <InputField
            label="Nom d’usage"
            value={displayName}
            onChangeText={setDisplayName}
          />
          <InputField
            label="Courriel"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <InputField
            label="Nouveau mot de passe (facultatif)"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
          />
          {newPassword ? (
            <InputField
              label="Confirmer le nouveau mot de passe"
              value={newPasswordConfirm}
              onChangeText={setNewPasswordConfirm}
              secureTextEntry
            />
          ) : null}
          {(email.trim().toLowerCase() !== user.email || Boolean(newPassword)) ? (
            <InputField
              label="Mot de passe actuel (requis pour modifier courriel ou mot de passe)"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
            />
          ) : null}

          <PrimaryButton
            title="Enregistrer le profil"
            onPress={handleSaveProfile}
            loading={saving}
          />

          <SecondaryButton
            title="Se déconnecter"
            tone="danger"
            onPress={() => setShowLogoutConfirm(true)}
            style={styles.logoutBtn}
          />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.subtitle}>Paramètres de connexion serveur</Text>
        <InputField
          label="URL de l’API RescueNet"
          value={apiUrlInput}
          onChangeText={setApiUrlInput}
          autoCapitalize="none"
          helperText="Émulateur Android : http://10.0.2.2:8000/api/v1 — Appareil physique : IP locale du PC."
        />
        <SecondaryButton title="Appliquer l’URL" onPress={handleSaveApiUrl} />
      </View>

      <ConfirmationDialog
        visible={showLogoutConfirm}
        title="Confirmer la déconnexion"
        message={
          pendingDraftsCount > 0
            ? `Vous avez ${pendingDraftsCount} signalement(s) non transmis en attente. Ils resteront verrouillés pour ce compte sur cet appareil. Voulez-vous vous déconnecter ?`
            : 'Votre session sera révoquée et les vues protégées seront fermées.'
        }
        confirmLabel="Déconnexion"
        destructive
        onConfirm={performLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    gap: spacing.md,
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
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.subtitle,
    marginBottom: spacing.md,
  },
  roleBox: {
    backgroundColor: colors.navySoft,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  roleText: {
    fontWeight: '700',
    color: colors.navy,
    fontSize: 15,
  },
  meta: {
    ...typography.caption,
    marginTop: 2,
  },
  logoutBtn: {
    marginTop: spacing.md,
  },
});
