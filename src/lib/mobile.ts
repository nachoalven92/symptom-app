import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';

export const isNative = Capacitor.isNativePlatform();

/**
 * Initializes mobile native features (Status Bar, Splash Screen, Back Button).
 */
export function initMobileApp(onBackPress?: () => boolean) {
  if (!isNative) return;

  // 1. Splash Screen Auto-Hide
  try {
    SplashScreen.hide().catch(() => {});
  } catch {}

  // 2. Status Bar configuration
  try {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#3B82F6' }).catch(() => {});
  } catch {}

  // 3. Android Back Button handling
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
