import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { supabase } from '@/integrations/supabase/client';

export const isNative = Capacitor.isNativePlatform();
export const ANDROID_OAUTH_REDIRECT = 'com.symptom.diario://login-callback';

let initialized = false;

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
 * Initializes mobile native features (Status Bar, Splash Screen, Back Button, OAuth Deep Links).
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

  // 4. Android Back Button handling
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

/**
 * Schedules local notifications natively for Android (works while app is closed).
 */
export async function scheduleNativeReminder(options: {
  id: number;
  title: string;
  body: string;
  hour: number;
  minute: number;
}) {
  if (!isNative) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return;
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: options.id,
          title: options.title,
          body: options.body,
          schedule: {
            on: {
              hour: options.hour,
              minute: options.minute,
            },
            repeats: true,
            allowWhileIdle: true,
          },
          smallIcon: 'ic_stat_icon',
          iconColor: '#3B82F6',
          sound: 'beep.wav',
        },
      ],
    });
  } catch (e) {
    console.warn('Local notifications error:', e);
  }
}
