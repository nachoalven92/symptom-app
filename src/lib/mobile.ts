import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import {
  LocalNotifications,
  type LocalNotificationSchema,
  type Weekday,
} from '@capacitor/local-notifications';
import { supabase } from '@/integrations/supabase/client';
import type { UserProfile } from './types';

export const isNative = Capacitor.isNativePlatform();
export const ANDROID_OAUTH_REDIRECT = 'com.symptom.diario://login-callback';
const REMINDER_CHANNEL_ID = 'symptom-reminders';

let initialized = false;
let reminderSyncQueue: Promise<void> = Promise.resolve();

/**
 * Completes an OAuth redirect URL from Android deep linking.
 */
async function handleAuthCallbackUrl(rawUrl: string) {
  if (!rawUrl.startsWith(ANDROID_OAUTH_REDIRECT)) return;

  try {
    const parsed = new URL(rawUrl);
    const code = parsed.searchParams.get('code');

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        console.error('Failed to exchange OAuth code:', error.message);
      } else if (data.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      }
    } else if (parsed.hash) {
      const hashParams = new URLSearchParams(parsed.hash.slice(1));
      const access_token = hashParams.get('access_token');
      const refresh_token = hashParams.get('refresh_token');
      if (access_token && refresh_token) {
        await supabase.auth.setSession({ access_token, refresh_token });
      }
    }
  } catch (err) {
    console.error('Error handling OAuth deep link:', err);
  } finally {
    await Browser.close().catch(() => {});
  }
}

/**
 * Starts Google OAuth sign-in on Web or Capacitor Android (via Chrome Custom Tabs).
 */
export async function signInWithGoogle() {
  if (isNative) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: ANDROID_OAUTH_REDIRECT,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) throw error;
    if (data?.url) {
      await Browser.open({ url: data.url });
    }
    return;
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/login`,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw error;
}

/**
 * Initializes mobile native features (Status Bar, Splash Screen, Back Button, OAuth Deep Links, Notification tap).
 */
export function initMobileApp(onBackPress?: () => boolean) {
  if (!isNative || initialized) return;
  initialized = true;

  // 1. Splash Screen Auto-Hide
  try {
    SplashScreen.hide().catch(() => {});
  } catch {}

  // 2. Status Bar configuration
  try {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#3B82F6' }).catch(() => {});
  } catch {}

  // 3. OAuth Deep Link listener (returns user from Google Chrome Custom Tab)
  App.addListener('appUrlOpen', ({ url }) => {
    void handleAuthCallbackUrl(url);
  }).catch(() => {});

  // 4. Navigate when user taps a local notification (even after cold start)
  LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    const route = action.notification?.extra?.route;
    if (typeof route === 'string' && route.startsWith('/') && window.location.pathname !== route) {
      window.history.pushState({}, '', route);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }).catch(() => {});

  // 5. Android Back Button handling
  App.addListener('backButton', ({ canGoBack }) => {
    if (onBackPress && onBackPress()) {
      return;
    }
    if (window.location.pathname === '/' || window.location.pathname === '/login') {
      App.exitApp();
    } else if (canGoBack) {
      window.history.back();
    } else {
      App.exitApp();
    }
  }).catch(() => {});
}

/**
 * Requests Android notification permission (and checks exact alarm support on Android 12+).
 */
export async function requestNativeReminderPermission(): Promise<'granted' | 'denied'> {
  if (!isNative) return 'denied';
  try {
    const current = await LocalNotifications.checkPermissions();
    let display = current.display;
    if (display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      display = req.display;
    }
    if (display !== 'granted') return 'denied';

    try {
      const exact = await LocalNotifications.checkExactNotificationSetting();
      if (exact.exact_alarm === 'prompt' || exact.exact_alarm === 'prompt-with-rationale') {
        await LocalNotifications.changeExactNotificationSetting();
      }
    } catch {
      /* Android < 12 or OEM restriction: standard allowWhileIdle scheduling still works */
    }

    return 'granted';
  } catch {
    return 'denied';
  }
}

function parseTime(hhmm: string): { hour: number; minute: number } | null {
  const parts = hhmm.split(':').map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
  const hour = Math.min(23, Math.max(0, parts[0]));
  const minute = Math.min(59, Math.max(0, parts[1]));
  return { hour, minute };
}

function buildScheduleEntries(params: {
  baseId: number;
  title: string;
  body: string;
  time: string;
  days: 'all' | 'hours' | 'custom';
  customDays?: number[];
  everyHours?: number;
  route: string;
}): LocalNotificationSchema[] {
  const parsed = parseTime(params.time);
  if (!parsed) return [];
  const { hour, minute } = parsed;

  const base = {
    title: params.title,
    body: params.body,
    channelId: REMINDER_CHANNEL_ID,
    smallIcon: 'ic_stat_icon',
    iconColor: '#3B82F6',
    extra: { route: params.route },
  };

  if (params.days === 'custom') {
    const selected = (params.customDays ?? []).filter((d) => d >= 0 && d <= 6);
    return selected.map((jsDay, idx) => ({
      ...base,
      id: params.baseId + idx,
      schedule: {
        on: {
          weekday: (jsDay + 1) as Weekday,
          hour,
          minute,
        },
        repeats: true,
        allowWhileIdle: true,
      },
    }));
  }

  if (params.days === 'hours') {
    const step = Math.min(24, Math.max(1, params.everyHours ?? 4));
    const entries: LocalNotificationSchema[] = [];
    let slotHour = hour;
    let idx = 0;
    while (slotHour < 24 && idx < 24) {
      entries.push({
        ...base,
        id: params.baseId + idx,
        schedule: {
          on: {
            hour: slotHour,
            minute,
          },
          repeats: true,
          allowWhileIdle: true,
        },
      });
      slotHour += step;
      idx++;
    }
    return entries;
  }

  return [
    {
      ...base,
      id: params.baseId,
      schedule: {
        on: {
          hour,
          minute,
        },
        repeats: true,
        allowWhileIdle: true,
      },
    },
  ];
}

/**
 * Synchronizes Android AlarmManager notifications with the user's saved profile.
 * Works when the app is completely closed (swiped away), as long as the user has not logged out.
 */
export function syncNativeReminders(profile: UserProfile | null): Promise<void> {
  if (!isNative) return Promise.resolve();

  reminderSyncQueue = reminderSyncQueue
    .then(async () => {
      try {
        await LocalNotifications.createChannel({
          id: REMINDER_CHANNEL_ID,
          name: profile?.lang === 'en' ? 'Symptom Reminders' : 'Recordatorios de Symptom',
          description:
            profile?.lang === 'en'
              ? 'Daily wellbeing and medication reminders'
              : 'Recordatorios diarios de registro y medicación',
          importance: 4,
          vibration: true,
          visibility: 1,
        }).catch(() => {});

        // Cancel previous Symptom reminders (IDs 100..299) so disabled/edited alarms don't linger
        const pending = await LocalNotifications.getPending();
        const toCancel = pending.notifications
          .filter((n) => n.id >= 100 && n.id < 300)
          .map((n) => ({ id: n.id }));
        if (toCancel.length > 0) {
          await LocalNotifications.cancel({ notifications: toCancel });
        }

        if (!profile) return;

        const r = profile.reminders;
        const mRem = profile.medReminders;
        const wantsAny = Boolean(r?.dailyEnabled || mRem?.enabled);
        if (!wantsAny) return;

        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') return;

        const es = profile.lang !== 'en';
        const notifications: LocalNotificationSchema[] = [];

        if (r?.dailyEnabled && r.dailyTime) {
          notifications.push(
            ...buildScheduleEntries({
              baseId: 100,
              title: 'SYMPTOM',
              body: es
                ? '¿Cómo te encuentras hoy? Toca para registrar tu día.'
                : 'How are you today? Tap to log your day.',
              time: r.dailyTime,
              days: r.days,
              customDays: r.customDays,
              everyHours: r.everyHours,
              route: '/log',
            })
          );
        }

        if (mRem?.enabled && mRem.time) {
          const medNames = profile.meds.map((x) => x.name).join(', ');
          notifications.push(
            ...buildScheduleEntries({
              baseId: 200,
              title: es ? '💊 Hora de tu medicación' : '💊 Medication time',
              body:
                medNames ||
                (es ? 'Recuerda tomar tus medicamentos.' : 'Remember to take your medication.'),
              time: mRem.time,
              days: mRem.days,
              customDays: mRem.customDays,
              everyHours: mRem.everyHours,
              route: '/',
            })
          );
        }

        if (notifications.length > 0) {
          await LocalNotifications.schedule({ notifications });
        }
      } catch (e) {
        console.warn('Local notifications sync error:', e);
      }
    })
    .catch(() => {});

  return reminderSyncQueue;
}

/**
 * Shares or saves a PDF file natively on Android.
 */
export async function sharePdfNative(blob: Blob, filename: string, title: string): Promise<boolean> {
  if (!isNative) return false;

  try {
    // Convert blob to base64
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result as string;
        const base64 = res.split(',')[1] || res;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    // Write file to Cache directory
    const savedFile = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });

    // Share via Android Native Share Sheet
    await Share.share({
      title,
      text: title,
      url: savedFile.uri,
      dialogTitle: title,
    });
    return true;
  } catch (error) {
    console.error('Error sharing PDF natively:', error);
    return false;
  }
}
