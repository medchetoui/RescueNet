import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  ConfirmationDialog,
  ErrorState,
  InputField,
  PasswordInput,
  PrimaryButton,
  SecondaryButton,
  StaggeredView,
} from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useDrafts } from '../../contexts/DraftsContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import {
  extractApiErrorMessage,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../../services/api';
import { updateMe } from '../../services/authService';
import { radii, spacing, typography } from '../../theme';

export function ProfileScreen() {
  const { user, signOut, refreshProfile } = useAuth();
  const { pendingDraftsCount } = useDrafts();
  const { colors, isDark, toggleTheme, reducedMotion } = useTheme();
  const { showToast } = useToast();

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
      showToast('Profil mis à jour avec succès.', 'success');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Impossible de mettre à jour le profil.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApiUrl = async () => {
    const saved = await setApiBaseUrl(apiUrlInput);
    setApiUrlInput(saved);
    showToast(`Serveur API : ${saved}`, 'success');
  };

  const performLogout = async () => {
    setShowLogoutConfirm(false);
    await signOut();
    showToast('Session déconnectée.', 'info');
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
          <Card>
            <View style={styles.themeRow}>
              <View style={styles.themeLeft}>
                <View style={[styles.iconPill, { backgroundColor: colors.navySoft }]}>
                  <Ionicons
                    name={isDark ? 'moon' : 'sunny'}
                    size={20}
                    color={colors.navy}
                  />
                </View>
                <View>
                  <Text style={[styles.subtitle, { color: colors.textPrimary, marginBottom: 0 }]}>
                    Mode sombre
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {isDark ? 'Thème sombre actif' : 'Thème clair actif'}
                    {reducedMotion ? ' • Animations réduites' : ''}
                  </Text>
                </View>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: colors.border, true: colors.navy }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Basculer le mode sombre"
              />
            </View>
          </Card>
        </StaggeredView>

        {user ? (
          <StaggeredView delay={60}>
            <Card>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Mon profil</Text>
              <View style={[styles.roleBox, { backgroundColor: colors.navySoft }]}>
                <Text style={[styles.roleText, { color: colors.navy }]}>
                  Rôle : {user.role_label}
                </Text>
                {user.zone ? (
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    Zone : {user.zone.name}
                  </Text>
                ) : null}
                {user.team ? (
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    Équipe : {user.team.name}
                  </Text>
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
              <PasswordInput
                label="Nouveau mot de passe (facultatif)"
                value={newPassword}
                onChangeText={setNewPassword}
                showStrengthMeter
              />
              {newPassword ? (
                <PasswordInput
                  label="Confirmer le nouveau mot de passe"
                  value={newPasswordConfirm}
                  onChangeText={setNewPasswordConfirm}
                />
              ) : null}
              {email.trim().toLowerCase() !== user.email || Boolean(newPassword) ? (
                <PasswordInput
                  label="Mot de passe actuel (requis)"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  helperText="Requis pour modifier votre courriel ou mot de passe."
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
            </Card>
          </StaggeredView>
        ) : null}

        <StaggeredView delay={120}>
          <Card>
            <Text style={[styles.subtitle, { color: colors.textPrimary }]}>
              Paramètres de connexion serveur
            </Text>
            <InputField
              label="URL de l’API RescueNet"
              value={apiUrlInput}
              onChangeText={setApiUrlInput}
              autoCapitalize="none"
              helperText="Émulateur Android : http://10.0.2.2:8000/api/v1 — Appareil physique : http://IP_PC:8001/api/v1"
            />
            <SecondaryButton title="Appliquer l’URL" onPress={handleSaveApiUrl} />
          </Card>
        </StaggeredView>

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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
    flexGrow: 1,
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  themeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  iconPill: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.title,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.subtitle,
    marginBottom: spacing.md,
  },
  roleBox: {
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  roleText: {
    fontWeight: '700',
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
