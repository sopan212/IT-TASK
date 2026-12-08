import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { deleteMedia } from './mediaService';
import type { ITAsset, ITAssetInput } from '../types/asset';

const ASSETS_COLLECTION = 'it_assets';

function toMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return undefined;
}

function mapDocToAsset(id: string, data: Record<string, unknown>): ITAsset {
  return {
    id,
    assetCode: String(data.assetCode ?? ''),
    serialNumber: String(data.serialNumber ?? ''),
    deviceName: String(data.deviceName ?? ''),
    brandModel: String(data.brandModel ?? ''),
    category: (data.category as ITAsset['category']) ?? 'Komputer & Laptop',
    location: String(data.location ?? ''),
    department: String(data.department ?? ''),
    assignedTo: String(data.assignedTo ?? ''),
    condition: (data.condition as ITAsset['condition']) ?? 'Baik',
    purchaseDate: String(data.purchaseDate ?? ''),
    warrantyEnd: String(data.warrantyEnd ?? ''),
    specsNotes: String(data.specsNotes ?? ''),
    assetPhoto: typeof data.assetPhoto === 'string' ? data.assetPhoto : '',
    assetPhotoName:
      typeof data.assetPhotoName === 'string' ? data.assetPhotoName : '',
    photoId: typeof data.photoId === 'string' ? data.photoId : '',
    photoThumb: typeof data.photoThumb === 'string' ? data.photoThumb : '',
    createdByEmail: String(data.createdByEmail ?? ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export function subscribeAssets(
  onData: (assets: ITAsset[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, ASSETS_COLLECTION),
    orderBy('assetCode', 'asc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToAsset(d.id, d.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => onError(error)
  );
}

export async function createAsset(input: ITAssetInput): Promise<string> {
  const docRef = await addDoc(collection(db, ASSETS_COLLECTION), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function createAssetsBatch(inputs: ITAssetInput[]): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < inputs.length; i += chunkSize) {
    const batch = writeBatch(db);
    const slice = inputs.slice(i, i + chunkSize);
    for (const input of slice) {
      const ref = doc(collection(db, ASSETS_COLLECTION));
      batch.set(ref, {
        ...input,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

export async function updateAsset(
  id: string,
  patch: Partial<ITAssetInput>
): Promise<void> {
  await updateDoc(doc(db, ASSETS_COLLECTION, id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAsset(id: string, photoId?: string): Promise<void> {
  await deleteDoc(doc(db, ASSETS_COLLECTION, id));
  if (photoId) {
    await deleteMedia(photoId);
  }
}
