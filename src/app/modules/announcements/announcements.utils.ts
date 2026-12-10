import { getFirebaseAdmin } from '../../utils/firebase';
import { User } from '../user/user.models';

type NotificationPayload = {
  title: string;
  description: string;
};

export type PushResult = { successCount: number; failureCount: number };

// Firebase accepts at most 500 tokens per multicast request
const BATCH_SIZE = 500;

const INVALID_TOKEN_CODES = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
];

export const sendNotification = async (
  fcmTokens: string[],
  payload: NotificationPayload,
): Promise<PushResult> => {
  const result: PushResult = { successCount: 0, failureCount: 0 };
  const firebase = getFirebaseAdmin();
  if (!firebase || !fcmTokens.length) return result;

  const invalidTokens: string[] = [];

  for (let i = 0; i < fcmTokens.length; i += BATCH_SIZE) {
    const tokens = fcmTokens.slice(i, i + BATCH_SIZE);
    try {
      const response = await firebase.messaging().sendEachForMulticast({
        tokens,
        notification: {
          title: payload.title,
          body: payload.description,
        },
        apns: {
          headers: {
            'apns-push-type': 'alert',
          },
          payload: {
            aps: {
              badge: 1,
              sound: 'default',
            },
          },
        },
      });
      result.successCount += response.successCount;
      result.failureCount += response.failureCount;
      response.responses.forEach((r, idx) => {
        if (!r.success && INVALID_TOKEN_CODES.includes(r.error?.code ?? '')) {
          invalidTokens.push(tokens[idx]);
        }
      });
    } catch (error) {
      console.error('Error sending push notifications:', error);
      result.failureCount += tokens.length;
    }
  }

  // Remove tokens of uninstalled apps / logged-out devices
  if (invalidTokens.length) {
    await User.updateMany(
      { fcmToken: { $in: invalidTokens } },
      { $set: { fcmToken: null } },
    );
  }

  return result;
};

export const getAllFcmTokens = async (): Promise<string[]> => {
  const tokens = await User.distinct('fcmToken', {
    isDeleted: false,
    fcmToken: { $nin: [null, ''] },
  });
  return tokens as string[];
};
