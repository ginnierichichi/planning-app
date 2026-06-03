import { Expo, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { AppNotification } from './types';
import { addNotification, getSubscribedTokensForApp, unsubscribeDeviceFromApp, loadData } from './storage';

function generateId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const expo = new Expo();

// Sends a push notification only to devices subscribed to the given application.
export async function sendPushNotifications(
  applicationId: string,
  title: string,
  body: string,
  data: Record<string, string> = {}
): Promise<void> {
  const tokens = getSubscribedTokensForApp(applicationId);
  if (tokens.length === 0) return;

  const messages: ExpoPushMessage[] = tokens
    .filter((token) => Expo.isExpoPushToken(token))
    .map((token) => ({ to: token, sound: 'default' as const, title, body, data, priority: 'high' as const }));

  if (messages.length === 0) return;

  for (const chunk of expo.chunkPushNotifications(messages)) {
    try {
      const tickets: ExpoPushTicket[] = await expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        if (ticket.status === 'error') {
          console.error(`Push error for token ${messages[i]?.to}:`, ticket.message);
          // Remove stale tokens automatically
          if (ticket.details?.error === 'DeviceNotRegistered') {
            const staleToken = messages[i]?.to as string;
            const allSubs = loadData().subscriptions;
            const sub = allSubs.find((s) => s.token === staleToken);
            if (sub) {
              sub.subscribedAppIds.forEach((appId) => unsubscribeDeviceFromApp(sub.deviceId, appId));
              console.log(`Cleaned up stale token for device ${sub.deviceId}`);
            }
          }
        }
      });
    } catch (err) {
      console.error('Push chunk error:', err instanceof Error ? err.message : err);
    }
  }
}

export function recordNotification(
  applicationId: string,
  applicationRef: string,
  type: AppNotification['type'],
  title: string,
  body: string
): AppNotification {
  const notification: AppNotification = {
    id: generateId(),
    applicationId,
    applicationRef,
    type,
    title,
    body,
    timestamp: new Date().toISOString(),
    isRead: false,
  };
  addNotification(notification);
  return notification;
}

export async function notifyAndRecord(
  applicationId: string,
  applicationRef: string,
  type: AppNotification['type'],
  title: string,
  body: string
): Promise<void> {
  recordNotification(applicationId, applicationRef, type, title, body);
  await sendPushNotifications(applicationId, title, body, { applicationId, applicationRef, type });
}
