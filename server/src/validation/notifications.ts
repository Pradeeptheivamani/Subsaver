import { z } from 'zod';

export const notificationSettingsSchema = z
  .object({
    emailRemindersEnabled: z.boolean(),
    reminderLeadDays: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(7),
    ]),
  })
  .strict();

export type NotificationSettingsInput = z.infer<typeof notificationSettingsSchema>;

