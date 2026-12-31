import { asCollectionId } from '@/domain/value-objects/Id';

import {
  ReminderScheduler,
  type NotificationsAdapter,
  type ScheduledNotificationInfo,
} from '../ReminderScheduler';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));

class MockNotificationsAdapter implements NotificationsAdapter {
  granted = true;
  scheduled: { identifier: string; collectionId: string; hour: number; minute: number }[] = [];
  private seq = 0;

  async requestPermissions(): Promise<boolean> {
    return this.granted;
  }

  async getAllScheduled(): Promise<ScheduledNotificationInfo[]> {
    return this.scheduled.map((s) => ({
      identifier: s.identifier,
      collectionId: s.collectionId,
    }));
  }

  async cancelScheduled(identifier: string): Promise<void> {
    this.scheduled = this.scheduled.filter((s) => s.identifier !== identifier);
  }

  async scheduleDaily(params: {
    title: string;
    body: string;
    hour: number;
    minute: number;
    collectionId: ReturnType<typeof asCollectionId>;
  }): Promise<string> {
    const identifier = `notif-${++this.seq}`;
    this.scheduled.push({
      identifier,
      collectionId: params.collectionId,
      hour: params.hour,
      minute: params.minute,
    });
    return identifier;
  }
}

describe('ReminderScheduler', () => {
  const colId = asCollectionId('col-1');

  it('schedules, reschedules without duplicates, and cancels reminders', async () => {
    const adapter = new MockNotificationsAdapter();
    const scheduler = new ReminderScheduler(adapter);

    const r1 = await scheduler.syncCollectionReminder({
      collectionId: colId,
      collectionName: '2026',
      enabled: true,
      localTime: '20:00',
    });
    expect(r1.status).toBe('scheduled');
    expect(adapter.scheduled).toHaveLength(1);

    // Reschedule should cancel previous and leave exactly 1
    const r2 = await scheduler.syncCollectionReminder({
      collectionId: colId,
      collectionName: '2026',
      enabled: true,
      localTime: '21:30',
    });
    expect(r2.status).toBe('scheduled');
    expect(adapter.scheduled).toHaveLength(1);
    expect(adapter.scheduled[0]?.hour).toBe(21);
    expect(adapter.scheduled[0]?.minute).toBe(30);

    // Disable cancels scheduled notification
    const r3 = await scheduler.syncCollectionReminder({
      collectionId: colId,
      collectionName: '2026',
      enabled: false,
      localTime: null,
    });
    expect(r3.status).toBe('cancelled');
    expect(adapter.scheduled).toHaveLength(0);
  });

  it('handles permission denial gracefully', async () => {
    const adapter = new MockNotificationsAdapter();
    adapter.granted = false;
    const scheduler = new ReminderScheduler(adapter);

    const result = await scheduler.syncCollectionReminder({
      collectionId: colId,
      collectionName: '2026',
      enabled: true,
      localTime: '09:00',
    });
    expect(result).toEqual({ status: 'permission_denied' });
    expect(adapter.scheduled).toHaveLength(0);
  });
});
