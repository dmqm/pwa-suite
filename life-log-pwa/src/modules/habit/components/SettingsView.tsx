import { useEffect, useState } from 'react';
import type { HabitTheme } from '../types';
import { habitStore, useHabitState } from '../lib/store';
import { THEME_OPTIONS } from './constants';

function showTestNotification() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const title = '打卡提醒通知已开启';
  const options: NotificationOptions = {
    body: '这是一条测试通知；本应用暂不提供定时或周期提醒。',
    icon: './icon.svg',
    tag: 'habit-welcome',
  };
  const fallback = () => {
    try {
      new Notification(title, options);
    } catch {
      // 部分浏览器不允许直接构造通知时静默降级
    }
  };
  const showViaRegistration = (reg?: ServiceWorkerRegistration) => {
    if (!reg) {
      fallback();
      return;
    }
    try {
      const result = reg.showNotification(title, options);
      if (result && typeof result.catch === 'function') result.catch(fallback);
    } catch {
      fallback();
    }
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => showViaRegistration(reg))
      .catch(fallback);
  } else {
    fallback();
  }
}

/** 偏好视图：模块外观主题、通知开关与数据说明。 */
export function SettingsView() {
  const state = useHabitState();
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const active = supported && state.notifications && Notification.permission === 'granted';
  const [notice, setNotice] = useState(() => {
    if (!state.notifications) return '';
    if (!supported) return '当前浏览器或环境不支持系统通知，已把打卡提醒重置为关闭。';
    if (Notification.permission !== 'granted') {
      return '检测到系统通知权限已失效，已把打卡提醒重置为关闭；如仍需要，请重新开启并授权。';
    }
    return '';
  });

  useEffect(() => {
    if (!state.notifications) return;
    const permissionGranted = supported && Notification.permission === 'granted';
    if (!permissionGranted) habitStore.setNotifications(false);
  }, [state.notifications, supported]);

  const handleSelectTheme = (theme: HabitTheme) => {
    habitStore.setTheme(theme);
  };

  const handleToggleNotifications = async () => {
    setNotice('');
    if (!supported) {
      setNotice('非常抱歉，当前浏览器或环境不支持系统通知。');
      return;
    }
    if (active) {
      habitStore.setNotifications(false);
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        habitStore.setNotifications(true);
        showTestNotification();
      } else {
        habitStore.setNotifications(false);
        setNotice('您拒绝了系统通知权限，请在浏览器或系统设置中手动开启通知。');
      }
    } catch {
      habitStore.setNotifications(false);
      setNotice('您拒绝了系统通知权限，请在浏览器或系统设置中手动开启通知。');
    }
  };

  return (
    <section className="habit-settings" aria-label="偏好">
      <div className="settings-list">
        <div className="glass-card">
          <div className="form-group habit-settings-group">
            <span className="form-label">界面外观</span>
            <div className="segment-control" role="group" aria-label="界面外观">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`segment-item ${state.theme === option.id ? 'active' : ''}`}
                  data-theme-option={option.id}
                  aria-pressed={state.theme === option.id}
                  onClick={() => handleSelectTheme(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={`glass-card ${supported ? '' : 'glass-card-disabled'}`}>
          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-title">打卡提醒通知</span>
              <span className="settings-item-desc">
                {supported
                  ? '开启后申请通知权限并发送一次测试通知（暂无定时提醒）'
                  : '当前浏览器或设备不支持推送通知'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label="打卡提醒通知"
              className={`switch-btn ${active ? 'active' : ''}`}
              disabled={!supported}
              onClick={() => {
                void handleToggleNotifications();
              }}
            />
          </div>
          {notice ? (
            <p className="habit-notice" role="alert">
              {notice}
            </p>
          ) : null}
        </div>

        <div className="glass-card">
          <span className="form-label">数据与备份</span>
          <p className="settings-item-desc habit-settings-text">
            习惯与打卡记录只保存在当前浏览器的 localStorage（<code>habit_tracker_data</code>
            ），不会上传到任何服务器。
          </p>
          <p className="settings-item-desc habit-settings-text">
            备份导出与导入恢复统一在生活簿「我的」页完成。
          </p>
          <a className="btn-secondary habit-me-link" href="#/me">
            去「我的」页备份
          </a>
        </div>
      </div>
    </section>
  );
}
