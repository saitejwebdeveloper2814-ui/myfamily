export interface FamilyProfile {
  id: string;
  name: string;
  dateOfBirth: string;
  photoDataUrl: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface EventFolder {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  sortOrder: number;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface EventSubfolder {
  id: string;
  folderId: string;
  folderName: string;
  name: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface FamilyPhoto {
  id: string;
  folderId: string;
  folderName: string;
  subfolderId: string;
  subfolderName: string;
  title: string;
  fileName: string;
  imageDataUrl: string;
  thumbnailDataUrl: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface UploadProgress {
  total: number;
  completed: number;
  failed: number;
  currentFileName: string;
  estimatedLabel: string;
  status: 'idle' | 'uploading' | 'completed' | 'cancelled' | 'error';
  errorMessage?: string;
}

export type ActiveSection = 'welcome' | 'gallery' | 'folders' | 'profiles' | 'special';
