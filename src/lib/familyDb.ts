import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { cleanPhotoTitle, compressGalleryPhoto } from './imageUtils';
import type {
  EventFolder,
  EventSubfolder,
  FamilyPhoto,
  FamilyProfile,
  UploadProgress,
} from '../types';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DOB_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SEED_STORAGE_KEY = 'my_family_archive_seeded_v1';

export const DEFAULT_HERO_IMAGE = '/src/assets/images/hero_family_portrait_1796918372902.jpg';

export const FIRESTORE_UPGRADE_URL =
  'https://console.firebase.google.com/project/coastal-nexus-zg33w/firestore/databases/ai-studio-ed52f054-691f-4e90-aa2c-b002bc8b4c29/data?openUpgradeDialog=true';

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('resource-exhausted') ||
    msg.includes('Quota exceeded') ||
    msg.includes('Quota limit exceeded')
  );
}

const STARTER_FOLDERS = [
  {
    id: 'folder_function',
    name: 'Function',
    description: 'Festivals, family dinners, housewarmings, and joyful gatherings under one roof.',
    coverImage: '/src/assets/images/folder_function_cover_1796918373677.jpg',
    sortOrder: 1,
  },
  {
    id: 'folder_milestone',
    name: 'Milestone',
    description: 'Birthdays, graduations, first steps, and chapters worth remembering forever.',
    coverImage: '/src/assets/images/folder_milestone_cover_1796918372537.jpg',
    sortOrder: 2,
  },
  {
    id: 'folder_marriage',
    name: 'Marriage',
    description: 'Sacred vows, wedding celebrations, receptions, and generations united in love.',
    coverImage: '/src/assets/images/folder_marriage_cover_1796918373641.jpg',
    sortOrder: 3,
  },
];

const STARTER_SUBFOLDERS = [
  {
    id: 'sub_function_reunion',
    folderId: 'folder_function',
    folderName: 'Function',
    name: 'Family Reunion',
  },
  {
    id: 'sub_milestone_birthdays',
    folderId: 'folder_milestone',
    folderName: 'Milestone',
    name: 'Birthday Celebrations',
  },
  {
    id: 'sub_marriage_ceremony',
    folderId: 'folder_marriage',
    folderName: 'Marriage',
    name: 'Wedding Ceremony',
  },
];

const STARTER_PHOTOS = [
  {
    id: 'photo_starter_function_1',
    folderId: 'folder_function',
    folderName: 'Function',
    subfolderId: 'sub_function_reunion',
    subfolderName: 'Family Reunion',
    title: 'Evening Lanterns & Family Table',
    fileName: 'family-reunion-lanterns.jpg',
    imageDataUrl: '/src/assets/images/folder_function_cover_1796918373677.jpg',
    thumbnailDataUrl: '/src/assets/images/folder_function_cover_1796918373677.jpg',
  },
  {
    id: 'photo_starter_milestone_1',
    folderId: 'folder_milestone',
    folderName: 'Milestone',
    subfolderId: 'sub_milestone_birthdays',
    subfolderName: 'Birthday Celebrations',
    title: 'Birthday Candles & Shared Applause',
    fileName: 'birthday-candles-milestone.jpg',
    imageDataUrl: '/src/assets/images/folder_milestone_cover_1796918372537.jpg',
    thumbnailDataUrl: '/src/assets/images/folder_milestone_cover_1796918372537.jpg',
  },
  {
    id: 'photo_starter_marriage_1',
    folderId: 'folder_marriage',
    folderName: 'Marriage',
    subfolderId: 'sub_marriage_ceremony',
    subfolderName: 'Wedding Ceremony',
    title: 'Under the Floral Arch',
    fileName: 'wedding-floral-arch.jpg',
    imageDataUrl: '/src/assets/images/folder_marriage_cover_1796918373641.jpg',
    thumbnailDataUrl: '/src/assets/images/folder_marriage_cover_1796918373641.jpg',
  },
];

export const INITIAL_FOLDERS: EventFolder[] = STARTER_FOLDERS.map((f) => ({
  ...f,
  isPublic: true,
}));

export const INITIAL_SUBFOLDERS: EventSubfolder[] = STARTER_SUBFOLDERS.map((s) => ({
  ...s,
  isPublic: true,
}));

export const INITIAL_PHOTOS: FamilyPhoto[] = STARTER_PHOTOS.map((p) => ({
  ...p,
  isPublic: true,
}));

export function generateSafeId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'item';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}_${Date.now()}_${rand}`.slice(0, 128);
}

export function slugToSafeId(prefix: string, label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 6);
  const id = `${prefix}_${slug || 'entry'}_${rand}`;
  return ID_PATTERN.test(id) ? id.slice(0, 128) : generateSafeId(prefix);
}

let seedPromise: Promise<void> | null = null;

export async function ensureStarterArchive(): Promise<void> {
  if (localStorage.getItem(SEED_STORAGE_KEY) === '1') {
    return;
  }
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const existingFolders = await getDocs(
        query(collection(db, 'folders'), where('isPublic', '==', true), limit(5))
      );

      if (!existingFolders.empty) {
        localStorage.setItem(SEED_STORAGE_KEY, '1');
        return;
      }

      // Step 1: Create starter folders
      const folderBatch = writeBatch(db);
      for (const f of STARTER_FOLDERS) {
        folderBatch.set(doc(db, 'folders', f.id), {
          ...f,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      }
      await folderBatch.commit();

      // Step 2: Create starter subfolders (parent folders now exist in Firestore)
      const subBatch = writeBatch(db);
      for (const s of STARTER_SUBFOLDERS) {
        subBatch.set(doc(db, 'subfolders', s.id), {
          ...s,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      }
      await subBatch.commit();

      // Step 3: Create starter photographs (parent folders & subfolders now exist)
      const photoBatch = writeBatch(db);
      for (const p of STARTER_PHOTOS) {
        photoBatch.set(doc(db, 'photos', p.id), {
          ...p,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      }
      await photoBatch.commit();

      localStorage.setItem(SEED_STORAGE_KEY, '1');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'folders');
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

export async function restoreDefaultFolders(): Promise<void> {
  try {
    const folderBatch = writeBatch(db);
    for (const f of STARTER_FOLDERS) {
      folderBatch.set(doc(db, 'folders', f.id), {
        ...f,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
    }
    await folderBatch.commit();

    const subBatch = writeBatch(db);
    for (const s of STARTER_SUBFOLDERS) {
      subBatch.set(doc(db, 'subfolders', s.id), {
        ...s,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
    }
    await subBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'folders');
  }
}

function toMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function fetchProfiles(maxCount = 60): Promise<FamilyProfile[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'profiles'), where('isPublic', '==', true), limit(maxCount))
    );
    return snapshot.docs
      .map((d) => d.data() as FamilyProfile)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function fetchFolders(maxCount = 40): Promise<EventFolder[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'folders'), where('isPublic', '==', true), limit(maxCount))
    );
    return snapshot.docs
      .map((d) => d.data() as EventFolder)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'folders');
  }
}

export async function fetchSubfolders(maxCount = 100): Promise<EventSubfolder[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'subfolders'), where('isPublic', '==', true), limit(maxCount))
    );
    return snapshot.docs
      .map((d) => d.data() as EventSubfolder)
      .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subfolders');
  }
}

export async function fetchPhotos(maxCount = 60): Promise<FamilyPhoto[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'photos'), where('isPublic', '==', true), limit(maxCount))
    );
    return snapshot.docs
      .map((d) => d.data() as FamilyPhoto)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'photos');
  }
}

export async function createProfile(
  name: string,
  dateOfBirth: string,
  photoDataUrl: string
): Promise<FamilyProfile> {
  const cleanName = name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Please enter your name.');
  }
  if (!DOB_PATTERN.test(dateOfBirth)) {
    throw new Error('Please choose a valid date of birth.');
  }
  if (!photoDataUrl || photoDataUrl.length < 5 || photoDataUrl.length > 300000) {
    throw new Error('Please upload a profile photograph under 300 KB.');
  }

  const id = generateSafeId('profile');
  const payload = {
    id,
    name: cleanName,
    dateOfBirth,
    photoDataUrl,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'profiles', id), payload);
    return {
      id,
      name: cleanName,
      dateOfBirth,
      photoDataUrl,
      isPublic: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `profiles/${id}`);
  }
}

export async function createFolder(
  name: string,
  description: string,
  coverImage: string,
  sortOrder: number
): Promise<EventFolder> {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Folder name cannot be empty.');
  }
  const cleanDescription =
    description.trim().slice(0, 240) || `Cherished photographs collected under ${cleanName}.`;
  const safeCover = (coverImage || DEFAULT_HERO_IMAGE).slice(0, 300000);

  const id = slugToSafeId('folder', cleanName);
  const payload = {
    id,
    name: cleanName,
    description: cleanDescription,
    coverImage: safeCover,
    sortOrder,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'folders', id), payload);
    return {
      id,
      name: cleanName,
      description: cleanDescription,
      coverImage: safeCover,
      sortOrder,
      isPublic: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `folders/${id}`);
  }
}

export async function createSubfolder(
  folder: Pick<EventFolder, 'id' | 'name'>,
  subfolderName: string
): Promise<EventSubfolder> {
  const cleanName = subfolderName.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Subfolder name cannot be empty.');
  }
  if (!ID_PATTERN.test(folder.id)) {
    throw new Error('Invalid parent folder identifier.');
  }

  const id = slugToSafeId('sub', `${folder.name}_${cleanName}`);
  const payload = {
    id,
    folderId: folder.id,
    folderName: folder.name.slice(0, 80),
    name: cleanName,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'subfolders', id), payload);
    return {
      id,
      folderId: folder.id,
      folderName: folder.name.slice(0, 80),
      name: cleanName,
      isPublic: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `subfolders/${id}`);
  }
}

export async function uploadPhotosBatch(
  files: File[],
  folder: Pick<EventFolder, 'id' | 'name'>,
  subfolder: Pick<EventSubfolder, 'id' | 'name'>,
  customTitlePrefix: string,
  onProgress: (progress: UploadProgress) => void,
  abortSignal?: AbortSignal
): Promise<{ uploaded: number; failed: number; createdPhotos: FamilyPhoto[] }> {
  const total = files.length;
  const isLargeBatch = total > 500;
  const estimatedLabel = isLargeBatch
    ? 'Large batch (>500 photos) — typically takes 2 to 3 minutes'
    : total > 20
      ? 'Medium batch — typically takes 10 to 30 seconds'
      : 'Standard upload — completes in 1 to 10 seconds';

  let completed = 0;
  let failed = 0;
  const createdPhotos: FamilyPhoto[] = [];

  onProgress({
    total,
    completed: 0,
    failed: 0,
    currentFileName: files[0]?.name || '',
    estimatedLabel,
    status: 'uploading',
  });

  // Chunk into batches of 15 photos so writes complete smoothly within 1-10s for small sets
  // and pace cleanly (~2-3 minutes) for 500+ photo archives without freezing the browser.
  const BATCH_SIZE = 15;
  const CONCURRENCY = 4;

  for (let start = 0; start < files.length; start += BATCH_SIZE) {
    if (abortSignal?.aborted) {
      onProgress({
        total,
        completed,
        failed,
        currentFileName: '',
        estimatedLabel,
        status: 'cancelled',
      });
      return { uploaded: completed, failed, createdPhotos };
    }

    const chunk = files.slice(start, start + BATCH_SIZE);
    const prepared: Array<{
      id: string;
      title: string;
      fileName: string;
      imageDataUrl: string;
      thumbnailDataUrl: string;
    }> = [];

    for (let i = 0; i < chunk.length; i += CONCURRENCY) {
      if (abortSignal?.aborted) break;
      const slice = chunk.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        slice.map(async (file) => {
          try {
            const { imageDataUrl, thumbnailDataUrl } = await compressGalleryPhoto(file);
            if (imageDataUrl.length > 650000 || thumbnailDataUrl.length > 180000) {
              return null;
            }
            const baseTitle = customTitlePrefix.trim()
              ? `${customTitlePrefix.trim()} — ${cleanPhotoTitle(file.name)}`
              : cleanPhotoTitle(file.name);
            return {
              id: generateSafeId('photo'),
              title: baseTitle.slice(0, 140),
              fileName: (file.name || 'family-photo.jpg').slice(0, 180),
              imageDataUrl,
              thumbnailDataUrl,
            };
          } catch {
            return null;
          }
        })
      );

      for (const item of results) {
        if (item) {
          prepared.push(item);
        } else {
          failed += 1;
        }
      }
    }

    if (prepared.length > 0) {
      const batch = writeBatch(db);
      for (const item of prepared) {
        batch.set(doc(db, 'photos', item.id), {
          id: item.id,
          folderId: folder.id,
          folderName: folder.name.slice(0, 80),
          subfolderId: subfolder.id,
          subfolderName: subfolder.name.slice(0, 100),
          title: item.title,
          fileName: item.fileName,
          imageDataUrl: item.imageDataUrl,
          thumbnailDataUrl: item.thumbnailDataUrl,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        completed += prepared.length;
        for (const item of prepared) {
          createdPhotos.push({
            id: item.id,
            folderId: folder.id,
            folderName: folder.name.slice(0, 80),
            subfolderId: subfolder.id,
            subfolderName: subfolder.name.slice(0, 100),
            title: item.title,
            fileName: item.fileName,
            imageDataUrl: item.imageDataUrl,
            thumbnailDataUrl: item.thumbnailDataUrl,
            isPublic: true,
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'photos');
      }
    }

    onProgress({
      total,
      completed,
      failed,
      currentFileName: chunk[chunk.length - 1]?.name || '',
      estimatedLabel,
      status: 'uploading',
    });

    // Gentle pacing for >500 photo batches so Firestore and browser UI remain responsive
    if (isLargeBatch && start + BATCH_SIZE < files.length) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
  }

  onProgress({
    total,
    completed,
    failed,
    currentFileName: '',
    estimatedLabel,
    status: 'completed',
  });

  return { uploaded: completed, failed, createdPhotos };
}

export async function deletePhoto(photoId: string): Promise<void> {
  if (!ID_PATTERN.test(photoId)) {
    throw new Error('Invalid photo ID.');
  }
  try {
    await deleteDoc(doc(db, 'photos', photoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `photos/${photoId}`);
  }
}

export async function deletePhotosBatch(photoIds: string[]): Promise<void> {
  const validIds = photoIds.filter((id) => ID_PATTERN.test(id));
  if (validIds.length === 0) return;

  try {
    const CHUNK = 200;
    for (let i = 0; i < validIds.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const id of validIds.slice(i, i + CHUNK)) {
        batch.delete(doc(db, 'photos', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'photos');
  }
}

export async function deleteProfile(profileId: string): Promise<void> {
  if (!ID_PATTERN.test(profileId)) {
    throw new Error('Invalid profile ID.');
  }
  try {
    await deleteDoc(doc(db, 'profiles', profileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `profiles/${profileId}`);
  }
}

export async function deleteSubfolderAndPhotos(
  subfolderId: string,
  knownPhotoIds?: string[]
): Promise<void> {
  if (!ID_PATTERN.test(subfolderId)) {
    throw new Error('Invalid subfolder ID.');
  }
  try {
    let ids = knownPhotoIds;
    if (!ids) {
      const photosSnap = await getDocs(
        query(collection(db, 'photos'), where('isPublic', '==', true), limit(1000))
      );
      ids = photosSnap.docs
        .filter((d) => (d.data() as FamilyPhoto).subfolderId === subfolderId)
        .map((d) => d.id);
    }

    if (ids.length > 0) {
      await deletePhotosBatch(ids);
    }

    await deleteDoc(doc(db, 'subfolders', subfolderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `subfolders/${subfolderId}`);
  }
}

export async function deleteFolderCascade(
  folderId: string,
  knownPhotoIds?: string[],
  knownSubfolderIds?: string[]
): Promise<void> {
  if (!ID_PATTERN.test(folderId)) {
    throw new Error('Invalid folder ID.');
  }
  try {
    let photoIds = knownPhotoIds;
    if (!photoIds) {
      const photosSnap = await getDocs(
        query(collection(db, 'photos'), where('isPublic', '==', true), limit(1000))
      );
      photoIds = photosSnap.docs
        .filter((d) => (d.data() as FamilyPhoto).folderId === folderId)
        .map((d) => d.id);
    }
    if (photoIds.length > 0) {
      await deletePhotosBatch(photoIds);
    }

    let subIds = knownSubfolderIds;
    if (!subIds) {
      const subSnap = await getDocs(
        query(collection(db, 'subfolders'), where('isPublic', '==', true), limit(300))
      );
      subIds = subSnap.docs
        .filter((d) => (d.data() as EventSubfolder).folderId === folderId)
        .map((d) => d.id);
    }
    if (subIds.length > 0) {
      const batch = writeBatch(db);
      for (const sid of subIds) {
        if (ID_PATTERN.test(sid)) {
          batch.delete(doc(db, 'subfolders', sid));
        }
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, 'folders', folderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `folders/${folderId}`);
  }
}
