import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import config from '../config';

// The service-account key is read at runtime (never compiled into the build),
// so the project builds without it. Path comes from FIREBASE_SERVICE_ACCOUNT_PATH,
// falling back to the legacy location src/app/firebase/firebase.json.
let initialized = false;

export const getFirebaseAdmin = (): typeof admin | null => {
  if (initialized) return admin;

  const keyPath = path.resolve(
    config.firebase_service_account_path ||
      path.join(process.cwd(), 'src/app/firebase/firebase.json'),
  );

  if (!fs.existsSync(keyPath)) {
    console.warn(
      `Firebase key not found at ${keyPath}: push notifications are disabled.`,
    );
    return null;
  }

  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }
  initialized = true;
  return admin;
};
