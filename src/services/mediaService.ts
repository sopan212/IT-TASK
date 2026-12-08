import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

const MEDIA_COLLECTION = 'it_media';
const memoryCache = new Map<string, string>();

export function createMediaId(prefix: 'task' | 'asset'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function saveMedia(
  mediaId: string,
  ownerType: 'task' | 'asset',
  dataUrl: string,
  userEmail: string
): Promise<void> {
  memoryCache.set(mediaId, dataUrl);
  await setDoc(doc(db, MEDIA_COLLECTION, mediaId), {
    ownerType,
    dataUrl,
    createdByEmail: userEmail,
    updatedAt: serverTimestamp(),
  });
}

export async function getMediaDataUrl(mediaId: string): Promise<string> {
  if (!mediaId) return '';
  const cached = memoryCache.get(mediaId);
  if (cached) return cached;

  const snap = await getDoc(doc(db, MEDIA_COLLECTION, mediaId));
  if (!snap.exists()) return '';
  const data = snap.data() as { dataUrl?: unknown };
  const url = typeof data.dataUrl === 'string' ? data.dataUrl : '';
  if (url) memoryCache.set(mediaId, url);
  return url;
}

export async function deleteMedia(mediaId: string): Promise<void> {
  if (!mediaId) return;
  memoryCache.delete(mediaId);
  try {
    await deleteDoc(doc(db, MEDIA_COLLECTION, mediaId));
  } catch {
    // Ignore if media doc was already absent
  }
}
