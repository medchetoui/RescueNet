import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Veuillez saisir un courriel valide.'),
  password: z.string().min(1, 'Le mot de passe est obligatoire.'),
});

export const registerSchema = z
  .object({
    display_name: z.string().trim().max(120, 'Maximum 120 caractères.').optional().default(''),
    email: z.string().trim().email('Veuillez saisir un courriel valide.'),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères.'),
    password_confirm: z.string().min(8, 'Confirmez votre mot de passe.'),
  })
  .refine((data) => data.password === data.password_confirm, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['password_confirm'],
  });

export const incidentDescriptionSchema = z.object({
  description: z
    .string()
    .max(2000, 'Le récit ne doit pas dépasser 2 000 caractères.')
    .default(''),
  additionalInfo: z
    .string()
    .max(500, 'Les précisions ne doivent pas dépasser 500 caractères.')
    .default(''),
  peopleCountText: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 0),
      'Indiquez un nombre entier positif ou laissez vide si inconnu.'
    ),
  injuries: z.enum(['oui', 'non', 'inconnu']),
  dangerLevel: z.enum(['faible', 'modere', 'eleve', 'inconnu']),
});

export const guestTrackingSchema = z.object({
  reference: z.string().trim().min(4, 'Référence requise (ex. INC-2026-0001).'),
  trackingSecret: z.string().trim().min(8, 'Preuve secrète requise.'),
});
