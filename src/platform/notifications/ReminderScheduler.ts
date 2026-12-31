import * as Notifications from 'expo-notifications';

import { getSeasonalReminderMessage } from '@/domain/reminders/reminderMessages';
import type { CollectionId } from '@/domain/value-objects/Id';

export interface ScheduledNotificationInfo {
  readonly identifier: string;
  readonly collectionId: string | null;
}

export interface NotificationsAdapter {
  requestPermissions(): Promise<boolean>;
  getAllScheduled(): Promise<ScheduledNotificationInfo[]>;
  cancelScheduled(identifier: string): Promise<void>;
  scheduleDaily(params: {
    title: string;
    body: string;
    hour: number;
    minute: number;
    collectionId: CollectionId;
  }): Promise<string>;
}

export class ExpoNotificationsAdapter implements NotificationsAdapter {
  async requestPermissions(): Promise<boolean> {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  }

  async getAllScheduled(): Promise<ScheduledNotificationInfo[]> {
    const items = await Notifications.getAllScheduledNotificationsAsync();
    return items.map((item) => ({
      identifier: item.identifier,
      collectionId:
        typeof item.content.data?.collectionId === 'string' ? item.content.data.collectionId : null,
    }));
  }

  async cancelScheduled(identifier: string): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  }

  async scheduleDaily(params: {
    title: string;
    body: string;
    hour: number;
    minute: number;
    collectionId: CollectionId;
  }): Promise<string> {
    return Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        data: { collectionId: params.collectionId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: params.hour,
        minute: params.minute,
      },
    });
  }
}

export type ScheduleReminderResult =
  | { readonly status: 'scheduled'; readonly identifier: string }
  | { readonly status: 'cancelled' }
  | { readonly status: 'permission_denied' }
  | { readonly status: 'invalid_time' };

export function parseReminderTime(hhmm: string): { hour: number; minute: number } | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export class ReminderScheduler {
  constructor(private readonly adapter: NotificationsAdapter = new ExpoNotificationsAdapter()) {}

  async cancelForCollection(collectionId: CollectionId): Promise<void> {
    const existing = await this.adapter.getAllScheduled();
    for (const item of existing) {
      if (item.collectionId === collectionId) {
        await this.adapter.cancelScheduled(item.identifier);
      }
    }
  }

  async syncCollectionReminder(params: {
    collectionId: CollectionId;
    collectionName: string;
    enabled: boolean;
    localTime: string | null;
    now?: Date;
  }): Promise<ScheduleReminderResult> {
    await this.cancelForCollection(params.collectionId);

    if (!params.enabled || !params.localTime) {
      return { status: 'cancelled' };
    }

    const parsed = parseReminderTime(params.localTime);
    if (!parsed) {
      return { status: 'invalid_time' };
    }

    const granted = await this.adapter.requestPermissions();
    if (!granted) {
      return { status: 'permission_denied' };
    }

    const message = getSeasonalReminderMessage(params.collectionName, params.now);
    const identifier = await this.adapter.scheduleDaily({
      title: message.title,
      body: message.body,
      hour: parsed.hour,
      minute: parsed.minute,
      collectionId: params.collectionId,
    });

    return { status: 'scheduled', identifier };
  }
}
