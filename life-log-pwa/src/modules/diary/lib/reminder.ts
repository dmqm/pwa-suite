import { getSetting, setSetting } from '../db/db';
import { toISODate } from './date';

export const REMINDER_ENABLED_KEY = 'reminderEnabled';
export const REMINDER_TIME_KEY = 'reminderTime';
export const REMINDER_LAST_KEY = 'lastRemindedDate';
export const DEFAULT_REMINDER_TIME = '21:00';
export const REMINDER_TICK_MS = 60 * 1000;

export interface ReminderSettings {
  enabled: boolean;
  time: string;
  lastRemindedDate: string;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function readReminderSettings(): Promise<ReminderSettings> {
  const [enabled, time, lastRemindedDate] = await Promise.all([
    getSetting(REMINDER_ENABLED_KEY, false),
    getSetting(REMINDER_TIME_KEY, DEFAULT_REMINDER_TIME),
    getSetting(REMINDER_LAST_KEY, ''),
  ]);
  return {
    enabled,
    time: TIME_PATTERN.test(time) ? time : DEFAULT_REMINDER_TIME,
    lastRemindedDate,
  };
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

/** 只在用户主动开启提醒时调用；已授权/已拒绝时直接返回现状。 */
export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

async function showReminderNotification(): Promise<void> {
  const title = '该写今天的日记了';
  const options: NotificationOptions = {
    body: '花几分钟记录今天吧，内容只会保存在这台设备上。',
    icon: './icon.svg',
    badge: './icon.svg',
    tag: 'diary-daily-reminder',
  };
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return;
    }
  }
  new Notification(title, options);
}

/** 到点且当天未提醒过则发通知并记录日期；返回是否真的提醒了。 */
export async function checkReminder(now: Date = new Date()): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false;

  const settings = await readReminderSettings();
  if (!settings.enabled) return false;

  const today = toISODate(now);
  if (settings.lastRemindedDate === today) return false;

  const [hours, minutes] = settings.time.split(':').map(Number);
  const dueAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours ?? 0,
    minutes ?? 0,
    0,
    0,
  );
  if (now.getTime() < dueAt.getTime()) return false;

  await showReminderNotification();
  await setSetting(REMINDER_LAST_KEY, today);
  return true;
}

/** 启动时检查一次，之后每分钟检查；返回清理函数。 */
export function startReminderWatcher(): () => void {
  void checkReminder().catch(() => {});
  const timer = window.setInterval(() => {
    void checkReminder().catch(() => {});
  }, REMINDER_TICK_MS);
  return () => window.clearInterval(timer);
}
