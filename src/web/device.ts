import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { NativeAuthSnapshot, NativeAuthStatus } from './native-auth-state.js';

export type DeviceStatus = {
  auth: NativeAuthSnapshot;
  restoreAllowed: boolean;
  signedIn: boolean;
  installationId: string;
  installationName: string;
  notifications: boolean;
  exactAlarms: boolean;
  location: boolean;
  timeChannel: boolean;
  locationChannel: boolean;
};
export type DeviceSetting = 'notification' | 'exact' | 'location' | 'timeChannel' | 'locationChannel';
type NativeResponse = { status: number; body?: unknown; auth: NativeAuthSnapshot; authRef: string; generation: string };
export type NativeLogout = { auth: NativeAuthSnapshot; serverConfirmed: boolean; localConfirmed: boolean; scopeCleared: boolean };
export type NativeFailure = { code?: string; data?: { status?: number; retryAfter?: string; auth?: NativeAuthSnapshot; authRef?: string; generation?: string;
  body?: { code?: string; details?: Record<string, unknown> } } };

const plugin = registerPlugin<{
  status(options?: { authRef?: string }): Promise<DeviceStatus>;
  authSnapshot(): Promise<{ auth: NativeAuthSnapshot }>;
  bind(options?: { authRef?: string }): Promise<DeviceStatus>;
  signIn(options: { authRef: string; invitation?: { code: string; key: string } }): Promise<NativeAuthStatus>;
  completeSession(options: { authRef: string }): Promise<NativeAuthStatus>;
  clearSession(options?: { authRef?: string }): Promise<NativeAuthStatus>;
  endSession(options?: { authRef?: string }): Promise<NativeLogout>;
  takeReminder(): Promise<{ reminderId?: string }>;
  request(options: { method: string; path: string; authRef: string; auth: NativeAuthSnapshot; body?: unknown; key?: string; revision?: string; timeoutMs?: number }): Promise<NativeResponse>;
  openSettings(options: { kind: DeviceSetting }): Promise<void>;
  locale(options: { locale: 'ko' | 'en' }): Promise<void>;
  addListener(event: 'capabilitiesChanged' | 'reminderOpened', callback: () => void): Promise<PluginListenerHandle>;
  addListener(event: 'authChanged', callback: (event: { auth: NativeAuthSnapshot }) => void): Promise<PluginListenerHandle>;
}>('NotifyDevice');

export function androidDevice() {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('NotifyDevice') ? plugin : undefined;
}
