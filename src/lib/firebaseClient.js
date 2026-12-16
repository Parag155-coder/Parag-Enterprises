import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !String(firebaseConfig.projectId).includes('your-firebase-project')
);

const app = isFirebaseConfigured
  ? getApps().length > 0
    ? getApps()[0]
    : initializeApp(firebaseConfig)
  : null;

export const firestoreDb = app ? getFirestore(app) : null;
export const firebaseAuth = app ? getAuth(app) : null;
export const firebaseStorage = app && firebaseConfig.storageBucket ? getStorage(app) : null;

/**
 * Uploads a Purchase Bill photo/PDF or Product image to Firebase Storage.
 */
export async function uploadFileToFirebaseStorage(file, folder = 'bills') {
  if (!file) return null;
  if (!firebaseStorage) {
    return {
      objectKey: `local/${folder}/${file.name}`,
      downloadUrl: URL.createObjectURL(file),
      storedInCloud: false,
    };
  }
  const safeName = String(file.name || 'file.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectKey = `${folder}/${Date.now()}-${safeName}`;
  const storageRef = ref(firebaseStorage, objectKey);
  await uploadBytes(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const downloadUrl = await getDownloadURL(storageRef);
  return {
    objectKey,
    downloadUrl,
    storedInCloud: true,
  };
}
