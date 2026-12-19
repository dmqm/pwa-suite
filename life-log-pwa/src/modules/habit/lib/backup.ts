/** 打卡模块备份：沿用旧小日常的备份结构，并支持与之兼容的本地加密外壳。 */

import type {
  Habit,
  HabitBackup,
  HabitColor,
  HabitEncryptedEnvelope,
  HabitState,
  HabitTheme,
  HabitTimeOfDay,
} from '../types';
import { LOCAL_CIPHER_ID, decryptLocal, wrapLocalEncryptedBackup } from './crypto';

const DEFAULT_FREQUENCY = [0, 1, 2, 3, 4, 5, 6];
const TIME_OF_DAY_OPTIONS: HabitTimeOfDay[] = ['morning', 'afternoon', 'evening', 'all'];
const COLOR_OPTIONS: HabitColor[] = ['green', 'orange', 'purple', 'blue', 'pink', 'lime'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHabitTheme(value: unknown): value is HabitTheme {
  return value === 'dark' || value === 'light' || value === 'auto';
}

function isHabitTimeOfDay(value: unknown): value is HabitTimeOfDay {
  return TIME_OF_DAY_OPTIONS.includes(value as HabitTimeOfDay);
}

function isHabitColor(value: unknown): value is HabitColor {
  return COLOR_OPTIONS.includes(value as HabitColor);
}

function readNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${label}缺失或不是有效文本`);
  }
  return value;
}

/** 构造与旧小日常一致的备份对象。 */
export function buildHabitBackup(state: Pick<HabitState, 'habits' | 'theme' | 'notifications'>): HabitBackup {
  return {
    habits: state.habits,
    theme: state.theme,
    notifications: state.notifications,
    version: '1.0',
  };
}

/** 构造格式化 JSON 文本备份。 */
export function buildHabitBackupText(state: Pick<HabitState, 'habits' | 'theme' | 'notifications'>): string {
  return JSON.stringify(buildHabitBackup(state), null, 2);
}

/** 构造备份文件内容：密码非空时生成旧小日常兼容的本地加密外壳。 */
export async function buildHabitBackupFile(
  state: Pick<HabitState, 'habits' | 'theme' | 'notifications'>,
  password?: string,
): Promise<{ text: string; encrypted: boolean }> {
  if (typeof password === 'string' && password.trim().length > 0) {
    const envelope = await wrapLocalEncryptedBackup(buildHabitBackupText(state), password);
    return { text: JSON.stringify(envelope, null, 2), encrypted: true };
  }
  return { text: buildHabitBackupText(state), encrypted: false };
}

/** 是否是旧小日常的普通备份（对象且 habits 为数组）。 */
export function isHabitBackup(raw: unknown): boolean {
  return isRecord(raw) && Array.isArray(raw.habits);
}

/** 是否是旧小日常兼容的本地加密备份外壳。 */
export function isHabitEncryptedEnvelope(raw: unknown): raw is HabitEncryptedEnvelope {
  return (
    isRecord(raw) &&
    raw.encrypted === true &&
    raw.localOnly === true &&
    raw.version === 1 &&
    raw.cipher === LOCAL_CIPHER_ID &&
    typeof raw.data === 'string' &&
    raw.data.length > 0
  );
}

function normalizeHabit(value: unknown, index: number): Habit {
  const label = `第 ${index + 1} 个习惯`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);

  const id = readNonEmptyString(value.id, `${label}的 id`);
  const name = readNonEmptyString(value.name, `${label}的名称`);

  const history: Record<string, boolean> = {};
  if (value.history !== undefined) {
    if (!isRecord(value.history)) throw new Error(`${label}的打卡记录格式不正确`);
    for (const [date, checked] of Object.entries(value.history)) {
      if (checked === true) history[date] = true;
    }
  }

  const frequency: number[] = [];
  if (Array.isArray(value.frequency)) {
    for (const entry of value.frequency) {
      if (
        typeof entry === 'number' &&
        Number.isInteger(entry) &&
        entry >= 0 &&
        entry <= 6 &&
        !frequency.includes(entry)
      ) {
        frequency.push(entry);
      }
    }
  }
  const normalizedFrequency = frequency.length > 0 ? frequency : [...DEFAULT_FREQUENCY];

  const timeOfDay: HabitTimeOfDay = isHabitTimeOfDay(value.timeOfDay) ? value.timeOfDay : 'morning';
  const color: HabitColor = isHabitColor(value.color) ? value.color : 'green';
  const icon = typeof value.icon === 'string' && value.icon.trim().length > 0 ? value.icon : 'droplet';
  const quote = typeof value.quote === 'string' ? value.quote : '';
  const createdAt =
    typeof value.createdAt === 'string' && value.createdAt.length > 0 ? value.createdAt : new Date().toISOString();

  return {
    id,
    name,
    quote,
    timeOfDay,
    color,
    icon,
    frequency: normalizedFrequency,
    createdAt,
    history,
  };
}

/** 严格校验并规范化打卡备份；失败抛出中文 Error。 */
export function validateHabitBackup(raw: unknown): HabitBackup {
  if (!isRecord(raw)) throw new Error('备份内容不是有效的 JSON 对象');
  if (!Array.isArray(raw.habits)) throw new Error('备份内容缺少有效的 habits 列表');

  const habits = raw.habits.map((item, index) => normalizeHabit(item, index));

  let theme: HabitTheme | undefined;
  if (raw.theme !== undefined) {
    if (!isHabitTheme(raw.theme)) throw new Error('备份中的主题设置无效，只能是 dark、light 或 auto');
    theme = raw.theme;
  }

  let notifications: boolean | undefined;
  if (raw.notifications !== undefined) {
    if (typeof raw.notifications !== 'boolean') throw new Error('备份中的通知开关必须是布尔值');
    notifications = raw.notifications;
  }

  const backup: HabitBackup = { habits };
  if (theme !== undefined) backup.theme = theme;
  if (notifications !== undefined) backup.notifications = notifications;
  if (typeof raw.version === 'string') backup.version = raw.version;
  return backup;
}

/** 解密旧小日常加密外壳并校验为打卡备份；失败抛出中文 Error。 */
export async function decryptHabitEnvelope(envelope: HabitEncryptedEnvelope, password: string): Promise<HabitBackup> {
  if (!envelope || typeof envelope.data !== 'string') {
    throw new Error('加密备份格式不正确');
  }

  let plaintext: string;
  try {
    plaintext = await decryptLocal(envelope.data, password);
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error('密码错误，或备份数据已被篡改/损坏。', { cause: error });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(plaintext);
  } catch {
    throw new Error('解密后的备份内容不是有效的 JSON');
  }

  return validateHabitBackup(parsed);
}
