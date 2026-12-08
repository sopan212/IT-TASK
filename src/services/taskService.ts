import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { deleteMedia } from './mediaService';
import type { ITTask, ITTaskInput, TaskStatus } from '../types/task';

const TASKS_COLLECTION = 'it_tasks';

function toMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return undefined;
}

function mapDocToTask(id: string, data: Record<string, unknown>): ITTask {
  return {
    id,
    ticketCode: String(data.ticketCode ?? ''),
    taskDate: String(data.taskDate ?? ''),
    monthKey: String(data.monthKey ?? ''),
    startTime: String(data.startTime ?? '08:00'),
    endTime: String(data.endTime ?? '08:30'),
    durationMinutes: Number(data.durationMinutes ?? 0),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    activityType: (data.activityType as ITTask['activityType']) ?? 'Incident',
    category: (data.category as ITTask['category']) ?? 'Classroom & AV',
    location: String(data.location ?? ''),
    requesterName: String(data.requesterName ?? ''),
    requesterUnit: String(data.requesterUnit ?? ''),
    priority: (data.priority as ITTask['priority']) ?? 'Medium',
    status: (data.status as TaskStatus) ?? 'Open',
    resolutionNotes: String(data.resolutionNotes ?? ''),
    rootCause: String(data.rootCause ?? ''),
    assetTag: String(data.assetTag ?? ''),
    assetId: typeof data.assetId === 'string' ? data.assetId : '',
    vendorNotes: String(data.vendorNotes ?? ''),
    completionPhoto:
      typeof data.completionPhoto === 'string' ? data.completionPhoto : '',
    completionPhotoName:
      typeof data.completionPhotoName === 'string'
        ? data.completionPhotoName
        : '',
    photoId: typeof data.photoId === 'string' ? data.photoId : '',
    photoThumb: typeof data.photoThumb === 'string' ? data.photoThumb : '',
    createdByEmail: String(data.createdByEmail ?? ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export function subscribeMonthlyTasks(
  monthKey: string,
  onData: (tasks: ITTask[]) => void,
  onError: (err: Error) => void
): () => void {
  const tasksRef = collection(db, TASKS_COLLECTION);
  const q =
    monthKey === 'ALL'
      ? query(tasksRef, orderBy('taskDate', 'desc'))
      : query(
          tasksRef,
          where('monthKey', '==', monthKey),
          orderBy('taskDate', 'desc')
        );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToTask(d.id, d.data() as Record<string, unknown>)
      );
      items.sort((a, b) => {
        if (a.taskDate !== b.taskDate) {
          return b.taskDate.localeCompare(a.taskDate);
        }
        return b.startTime.localeCompare(a.startTime);
      });
      onData(items);
    },
    (error) => {
      onError(error);
    }
  );
}

export async function createTask(input: ITTaskInput): Promise<string> {
  const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateTask(
  id: string,
  patch: Partial<ITTaskInput>
): Promise<void> {
  await updateDoc(doc(db, TASKS_COLLECTION, id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function updateTaskStatus(
  id: string,
  status: TaskStatus
): Promise<void> {
  await updateDoc(doc(db, TASKS_COLLECTION, id), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTask(id: string, photoId?: string): Promise<void> {
  await deleteDoc(doc(db, TASKS_COLLECTION, id));
  if (photoId) {
    await deleteMedia(photoId);
  }
}

export async function fetchTasksByAsset(
  assetCode: string,
  assetId?: string
): Promise<ITTask[]> {
  const tasksRef = collection(db, TASKS_COLLECTION);
  const queries = [];
  if (assetCode.trim()) {
    queries.push(getDocs(query(tasksRef, where('assetTag', '==', assetCode.trim()))));
  }
  if (assetId) {
    queries.push(getDocs(query(tasksRef, where('assetId', '==', assetId))));
  }
  if (queries.length === 0) return [];

  const snapshots = await Promise.all(queries);
  const byId = new Map<string, ITTask>();
  for (const snap of snapshots) {
    snap.docs.forEach((d) => {
      if (!byId.has(d.id)) {
        byId.set(d.id, mapDocToTask(d.id, d.data() as Record<string, unknown>));
      }
    });
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.taskDate !== b.taskDate) return b.taskDate.localeCompare(a.taskDate);
    return b.startTime.localeCompare(a.startTime);
  });
}
