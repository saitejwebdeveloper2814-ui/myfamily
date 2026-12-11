import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Lock,
  RotateCcw,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  createFolder,
  createSubfolder,
  DEFAULT_HERO_IMAGE,
  deleteFolderCascade,
  deletePhoto,
  deletePhotosBatch,
  deleteProfile,
  deleteSubfolderAndPhotos,
  restoreDefaultFolders,
  uploadPhotosBatch,
} from '../lib/familyDb';
import type {
  EventFolder,
  EventSubfolder,
  FamilyPhoto,
  FamilyProfile,
  UploadProgress,
} from '../types';

interface SpecialPortalProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  folders: EventFolder[];
  subfolders: EventSubfolder[];
  photos: FamilyPhoto[];
  profiles: FamilyProfile[];
  onFolderCreated: (folder: EventFolder) => void;
  onSubfolderCreated: (subfolder: EventSubfolder) => void;
  onPhotosUploaded: (newPhotos: FamilyPhoto[]) => void;
  onPhotosDeleted: (photoIds: string[]) => void;
  onProfileDeleted: (profileId: string) => void;
  onSubfolderDeleted: (subfolderId: string) => void;
  onFolderDeleted: (folderId: string) => void;
  onDefaultsRestored: () => void;
}

const PORTAL_PASSCODE = 'SRBS';

function formatBirthDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function SpecialPortal({
  isUnlocked,
  onUnlock,
  onLock,
  folders,
  subfolders,
  photos,
  profiles,
  onFolderCreated,
  onSubfolderCreated,
  onPhotosUploaded,
  onPhotosDeleted,
  onProfileDeleted,
  onSubfolderDeleted,
  onFolderDeleted,
  onDefaultsRestored,
}: SpecialPortalProps) {
  // Password Gate State
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Special Portal Workspace Tab
  const [portalTab, setPortalTab] = useState<'upload' | 'delete'>('upload');

  // Upload & Folder Selection State
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [creatingNewFolder, setCreatingNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDescription, setNewFolderDescription] = useState('');

  const [selectedSubfolderId, setSelectedSubfolderId] = useState<string>('');
  const [creatingNewSubfolder, setCreatingNewSubfolder] = useState(false);
  const [newSubfolderName, setNewSubfolderName] = useState('');

  const [batchTitlePrefix, setBatchTitlePrefix] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({
    total: 0,
    completed: 0,
    failed: 0,
    currentFileName: '',
    estimatedLabel: '',
    status: 'idle',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Delete & Manage Folder State
  const [deleteSubTab, setDeleteSubTab] = useState<'photos' | 'profiles' | 'folders'>('photos');
  const [deleteFilterFolderId, setDeleteFilterFolderId] = useState<string>('ALL');
  const [deleteFilterSubfolderId, setDeleteFilterSubfolderId] = useState<string>('ALL');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState('');

  // Sync default selected folder & reset if deleted
  useEffect(() => {
    if (folders.length === 0) {
      setSelectedFolderId('');
      return;
    }
    const stillExists = folders.some((f) => f.id === selectedFolderId);
    if (!selectedFolderId || !stillExists) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolderId]);

  useEffect(() => {
    if (deleteFilterFolderId !== 'ALL' && !folders.some((f) => f.id === deleteFilterFolderId)) {
      setDeleteFilterFolderId('ALL');
      setDeleteFilterSubfolderId('ALL');
    }
  }, [folders, deleteFilterFolderId]);

  useEffect(() => {
    if (
      deleteFilterSubfolderId !== 'ALL' &&
      !subfolders.some((s) => s.id === deleteFilterSubfolderId)
    ) {
      setDeleteFilterSubfolderId('ALL');
    }
  }, [subfolders, deleteFilterSubfolderId]);

  const activeCategorySubfolders = useMemo(() => {
    if (!selectedFolderId || creatingNewFolder) return [];
    return subfolders.filter((s) => s.folderId === selectedFolderId);
  }, [subfolders, selectedFolderId, creatingNewFolder]);

  useEffect(() => {
    if (creatingNewFolder || creatingNewSubfolder) return;
    if (activeCategorySubfolders.length > 0) {
      const stillValid = activeCategorySubfolders.some((s) => s.id === selectedSubfolderId);
      if (!stillValid) {
        setSelectedSubfolderId(activeCategorySubfolders[0].id);
      }
    } else {
      setSelectedSubfolderId('');
    }
  }, [activeCategorySubfolders, selectedSubfolderId, creatingNewFolder, creatingNewSubfolder]);

  // Delete view filtered photos
  const filteredDeletePhotos = useMemo(() => {
    return photos.filter((p) => {
      if (deleteFilterFolderId !== 'ALL' && p.folderId !== deleteFilterFolderId) return false;
      if (deleteFilterSubfolderId !== 'ALL' && p.subfolderId !== deleteFilterSubfolderId) {
        return false;
      }
      return true;
    });
  }, [photos, deleteFilterFolderId, deleteFilterSubfolderId]);

  const deleteFilterSubfolders = useMemo(() => {
    if (deleteFilterFolderId === 'ALL') return subfolders;
    return subfolders.filter((s) => s.folderId === deleteFilterFolderId);
  }, [subfolders, deleteFilterFolderId]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() === PORTAL_PASSCODE) {
      setPasswordError('');
      setPasswordInput('');
      onUnlock();
    } else {
      setPasswordError('Incorrect password. Please enter the Special Portal passcode.');
    }
  };

  const addFilesToQueue = (incomingFiles: FileList | File[]) => {
    setUploadError('');
    const imageFiles = Array.from(incomingFiles).filter((file) =>
      file.type.startsWith('image/')
    );
    if (imageFiles.length === 0) {
      setUploadError('Only image files (JPG, PNG, WebP) can be added to the family archive.');
      return;
    }
    setQueuedFiles((prev) => [...prev, ...imageFiles]);
  };

  const handleDropPhotos = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      addFilesToQueue(e.dataTransfer.files);
    }
  };

  const handleStartUpload = async () => {
    setUploadError('');

    if (queuedFiles.length === 0) {
      setUploadError('Please select or drag and drop at least one photograph first.');
      return;
    }

    try {
      // 1. Resolve or create Main Event Folder
      let targetFolder: Pick<EventFolder, 'id' | 'name'>;
      if (creatingNewFolder || folders.length === 0) {
        if (!newFolderName.trim()) {
          setUploadError('Please enter a name for the new Event Category folder.');
          return;
        }
        const createdFolder = await createFolder(
          newFolderName,
          newFolderDescription,
          DEFAULT_HERO_IMAGE,
          folders.length + 1
        );
        targetFolder = createdFolder;
        onFolderCreated(createdFolder);
        setSelectedFolderId(createdFolder.id);
        setCreatingNewFolder(false);
        setNewFolderName('');
        setNewFolderDescription('');
      } else {
        const found = folders.find((f) => f.id === selectedFolderId);
        if (!found) {
          setUploadError('Please select an Event Category folder.');
          return;
        }
        targetFolder = found;
      }

      // 2. Resolve or create Subfolder
      let targetSubfolder: Pick<EventSubfolder, 'id' | 'name'>;
      if (
        creatingNewSubfolder ||
        creatingNewFolder ||
        activeCategorySubfolders.length === 0 ||
        !selectedSubfolderId
      ) {
        const nameToCreate = newSubfolderName.trim();
        if (!nameToCreate) {
          setUploadError(
            `Please enter a subfolder name inside "${targetFolder.name}" before adding photos.`
          );
          return;
        }
        const createdSub = await createSubfolder(targetFolder, nameToCreate);
        targetSubfolder = createdSub;
        onSubfolderCreated(createdSub);
        setSelectedSubfolderId(createdSub.id);
        setCreatingNewSubfolder(false);
        setNewSubfolderName('');
      } else {
        const foundSub = subfolders.find((s) => s.id === selectedSubfolderId);
        if (!foundSub) {
          setUploadError('Please select or create a subfolder.');
          return;
        }
        targetSubfolder = foundSub;
      }

      // 3. Upload photos in batches
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const result = await uploadPhotosBatch(
        queuedFiles,
        targetFolder,
        targetSubfolder,
        batchTitlePrefix,
        (prog) => setUploadProgress(prog),
        controller.signal
      );

      if (result.createdPhotos.length > 0) {
        onPhotosUploaded(result.createdPhotos);
      }

      if (result.uploaded > 0) {
        setQueuedFiles([]);
        setBatchTitlePrefix('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Photo upload failed.';
      setUploadError(msg);
      setUploadProgress((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: msg,
      }));
    } finally {
      abortControllerRef.current = null;
    }
  };

  // Delete Handlers (Guaranteed instant Firestore deletion)
  const handleDeleteSinglePhoto = async (photoId: string) => {
    setBusyId(photoId);
    setActionNotice('');
    try {
      await deletePhoto(photoId);
      onPhotosDeleted([photoId]);
      setSelectedPhotoIds((prev) => prev.filter((id) => id !== photoId));
      setActionNotice('Photograph deleted permanently from Firebase.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to delete photograph.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSelectedPhotos = async () => {
    if (selectedPhotoIds.length === 0) return;
    setBusyId('batch_photos');
    setActionNotice('');
    try {
      const count = selectedPhotoIds.length;
      const toDelete = [...selectedPhotoIds];
      await deletePhotosBatch(toDelete);
      onPhotosDeleted(toDelete);
      setSelectedPhotoIds([]);
      setActionNotice(`${count} ${count === 1 ? 'photograph' : 'photographs'} deleted permanently.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to delete selected photos.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProfile = async (profile: FamilyProfile) => {
    setBusyId(profile.id);
    setActionNotice('');
    try {
      await deleteProfile(profile.id);
      onProfileDeleted(profile.id);
      setActionNotice(`Profile for "${profile.name}" deleted permanently.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to delete profile.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSubfolder = async (sub: EventSubfolder) => {
    setBusyId(sub.id);
    setActionNotice('');
    try {
      const photoIds = photos.filter((p) => p.subfolderId === sub.id).map((p) => p.id);
      await deleteSubfolderAndPhotos(sub.id, photoIds);
      onSubfolderDeleted(sub.id);
      setActionNotice(`Subfolder "${sub.name}" and its photos deleted permanently.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to delete subfolder.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreDefaults = async () => {
    setBusyId('restore_defaults');
    setActionNotice('');
    try {
      await restoreDefaultFolders();
      onDefaultsRestored();
      setActionNotice('Default folders (Function, Milestone, Marriage) restored.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to restore default folders.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFolder = async (folder: EventFolder) => {
    setBusyId(folder.id);
    setActionNotice('');
    try {
      const photoIds = photos.filter((p) => p.folderId === folder.id).map((p) => p.id);
      const subIds = subfolders.filter((s) => s.folderId === folder.id).map((s) => s.id);
      await deleteFolderCascade(folder.id, photoIds, subIds);
      onFolderDeleted(folder.id);
      setActionNotice(`Folder "${folder.name}" deleted permanently.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to delete folder.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isUnlocked) {
    return (
      <section className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 flex justify-center">
        <div className="max-w-md w-full bg-white border border-[#E7E5E0] rounded-2xl p-8 space-y-6">
          <div className="w-12 h-12 rounded-xl bg-[#1E4D3B]/10 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#1E4D3B]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#57534E]">
              Protected Archive Management
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#18181B]">
              Special Portal Access
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Enter the Special Portal password to create folders and subfolders, upload family
              photographs, or remove photos and profiles.
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="special-portal-password"
                className="block text-sm font-medium text-[#18181B] mb-1.5"
              >
                Portal Password
              </label>
              <div className="relative">
                <input
                  id="special-portal-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter passcode"
                  autoComplete="off"
                  className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:border-[#1E4D3B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#57534E] hover:text-[#18181B]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {passwordError && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
              >
                {passwordError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>Unlock Special Portal</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  const uploadPercent =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.completed / uploadProgress.total) * 100)
      : 0;

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10 md:py-14 space-y-10">
      {/* Special Portal Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E5E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#1E4D3B] mb-1">
            Special Portal · Passcode Verified
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#18181B]">
            Archive Studio & Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Add photographs into event categories and subfolders, or manage deletions across photos
            and profiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
            <button
              type="button"
              onClick={() => setPortalTab('upload')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                portalTab === 'upload'
                  ? 'bg-white text-[#18181B] shadow-sm'
                  : 'text-[#57534E] hover:text-[#18181B]'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Photos & Folders</span>
            </button>
            <button
              type="button"
              onClick={() => setPortalTab('delete')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                portalTab === 'delete'
                  ? 'bg-white text-[#18181B] shadow-sm'
                  : 'text-[#57534E] hover:text-[#18181B]'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete Photos & Profiles</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#18181B] bg-white border border-[#E7E5E0] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Portal</span>
          </button>
        </div>
      </div>

      {/* TAB 1: ADD PHOTOS & FOLDERS (Only place where Add Photos button exists!) */}
      {portalTab === 'upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Step 1: Event Category & Subfolder Selection */}
          <div className="lg:col-span-5 bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-7 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#18181B]">
                01. Choose Event & Subfolder
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Select the main event category (Function, Milestone, Marriage, etc.) and subfolder
                name where your photos belong.
              </p>
            </div>

            {/* Event Category Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="event-category-select"
                  className="text-sm font-medium text-[#18181B]"
                >
                  Event Category (Main Folder)
                </label>
                <button
                  type="button"
                  onClick={() => setCreatingNewFolder((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E4D3B] hover:underline whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{creatingNewFolder ? 'Select existing' : 'New category'}</span>
                </button>
              </div>

              {creatingNewFolder || folders.length === 0 ? (
                <div className="space-y-3 p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0]">
                  <input
                    type="text"
                    maxLength={80}
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="New folder name (e.g., Travel, Festivals)"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#1E4D3B]"
                  />
                  <input
                    type="text"
                    maxLength={240}
                    value={newFolderDescription}
                    onChange={(e) => setNewFolderDescription(e.target.value)}
                    placeholder="Short description (optional)"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>
              ) : (
                <select
                  id="event-category-select"
                  value={selectedFolderId}
                  onChange={(e) => {
                    setSelectedFolderId(e.target.value);
                    setCreatingNewSubfolder(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:border-[#1E4D3B]"
                >
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Subfolder Selector / Creator */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="subfolder-select"
                  className="text-sm font-medium text-[#18181B]"
                >
                  Subfolder Name
                </label>
                {!creatingNewFolder && activeCategorySubfolders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreatingNewSubfolder((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E4D3B] hover:underline whitespace-nowrap shrink-0"
                  >
                    <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{creatingNewSubfolder ? 'Choose existing' : 'New subfolder'}</span>
                  </button>
                )}
              </div>

              {creatingNewFolder ||
              creatingNewSubfolder ||
              activeCategorySubfolders.length === 0 ? (
                <input
                  id="subfolder-select"
                  type="text"
                  maxLength={100}
                  value={newSubfolderName}
                  onChange={(e) => setNewSubfolderName(e.target.value)}
                  placeholder="Enter subfolder name (e.g., Reception Night)"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:border-[#1E4D3B]"
                />
              ) : (
                <select
                  id="subfolder-select"
                  value={selectedSubfolderId}
                  onChange={(e) => setSelectedSubfolderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:border-[#1E4D3B]"
                >
                  {activeCategorySubfolders.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Optional Caption Prefix */}
            <div className="space-y-1.5">
              <label
                htmlFor="batch-title-prefix"
                className="block text-sm font-medium text-[#18181B]"
              >
                Occasion Title Prefix (Optional)
              </label>
              <input
                id="batch-title-prefix"
                type="text"
                maxLength={60}
                value={batchTitlePrefix}
                onChange={(e) => setBatchTitlePrefix(e.target.value)}
                placeholder="e.g., Summer 2026"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:border-[#1E4D3B]"
              />
            </div>

            <div className="pt-3 border-t border-[#E7E5E0] text-xs text-[#57534E] space-y-1">
              <p>Upload speed guide:</p>
              <p className="tabular-nums">
                1–10 photos save in 1 to 10 seconds · Large albums (&gt;500 photos) save in 2 to 3
                minutes.
              </p>
            </div>
          </div>

          {/* Step 2: Drag & Drop + Add Photos Button */}
          <div className="lg:col-span-7 bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#18181B]">
                  02. Drag & Drop Photographs
                </h2>
                <p className="text-xs text-[#57534E] mt-1">
                  Drop individual photos or hundreds at once to save permanently in Firebase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Photos</span>
              </button>
            </div>

            {/* Drag and Drop Area */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDropPhotos}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-[#1E4D3B] bg-[#1E4D3B]/5'
                  : 'border-[#D6D3CD] bg-[#FAF9F6] hover:border-[#1E4D3B]/60'
              }`}
            >
              <Upload className="w-8 h-8 text-[#1E4D3B] mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-[#18181B]">
                Drag and drop family photos here, or click to select files
              </p>
              <p className="text-xs text-[#57534E] mt-1">
                Supports single shots or bulk selections (500+ photos supported)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    addFilesToQueue(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
            </div>

            {/* Queued Files Summary */}
            {queuedFiles.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#18181B] tabular-nums">
                      {queuedFiles.length}{' '}
                      {queuedFiles.length === 1 ? 'photograph' : 'photographs'} ready to save
                    </p>
                    <p className="text-xs text-[#57534E]">
                      {queuedFiles.length > 500
                        ? 'Estimated save time: 2 to 3 minutes for >500 photos'
                        : 'Estimated save time: 1 to 10 seconds'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQueuedFiles([])}
                      disabled={uploadProgress.status === 'uploading'}
                      className="px-3 py-2 text-xs font-medium text-[#57534E] hover:text-[#18181B] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Clear Queue
                    </button>
                    <button
                      type="button"
                      onClick={handleStartUpload}
                      disabled={uploadProgress.status === 'uploading'}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {uploadProgress.status === 'uploading'
                        ? 'Saving to Firebase...'
                        : 'Save Photos to Archive'}
                    </button>
                  </div>
                </div>

                <div className="max-h-36 overflow-y-auto divide-y divide-[#E7E5E0] text-xs text-[#57534E]">
                  {queuedFiles.slice(0, 12).map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="py-1.5 flex items-center justify-between gap-3"
                    >
                      <span className="truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${file.name} from queue`}
                        className="text-[#57534E] hover:text-red-700 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {queuedFiles.length > 12 && (
                    <div className="py-1.5 text-[#57534E] tabular-nums">
                      + {queuedFiles.length - 12} more photographs queued
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Upload Progress Bar */}
            {uploadProgress.status !== 'idle' && (
              <div className="p-4 rounded-xl border border-[#E7E5E0] bg-white space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#18181B]">
                    {uploadProgress.status === 'completed' && (
                      <CheckCircle2 className="w-4 h-4 text-[#1E4D3B]" aria-hidden="true" />
                    )}
                    <span>
                      {uploadProgress.status === 'uploading' &&
                        `Uploading ${uploadProgress.completed} of ${uploadProgress.total}...`}
                      {uploadProgress.status === 'completed' &&
                        `Saved ${uploadProgress.completed} photographs permanently to Firebase`}
                      {uploadProgress.status === 'cancelled' && 'Upload cancelled'}
                      {uploadProgress.status === 'error' && 'Upload interrupted'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-[#57534E] tabular-nums">
                      {uploadPercent}%
                    </span>
                    {uploadProgress.status === 'uploading' && (
                      <button
                        type="button"
                        onClick={() => abortControllerRef.current?.abort()}
                        className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-full h-2 bg-[#F3F1EC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E4D3B] transition-all duration-200"
                    style={{ width: `${uploadPercent}%` }}
                  />
                </div>

                <p className="text-xs text-[#57534E]">
                  {uploadProgress.estimatedLabel}
                  {uploadProgress.currentFileName &&
                    uploadProgress.status === 'uploading' &&
                    ` · ${uploadProgress.currentFileName}`}
                </p>
              </div>
            )}

            {uploadError && (
              <p
                role="alert"
                className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5"
              >
                {uploadError}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DELETE & MANAGE FOLDER (Photos, Profiles, Folders) */}
      {portalTab === 'delete' && (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E7E5E0] pb-5">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#18181B]">
                Delete & Manage Folder
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Permanently remove photographs, member profiles, or folders from the Firebase
                database.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg self-start md:self-auto">
              <button
                type="button"
                onClick={() => setDeleteSubTab('photos')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  deleteSubTab === 'photos'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                Photos ({photos.length})
              </button>
              <button
                type="button"
                onClick={() => setDeleteSubTab('profiles')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  deleteSubTab === 'profiles'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                Profiles ({profiles.length})
              </button>
              <button
                type="button"
                onClick={() => setDeleteSubTab('folders')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  deleteSubTab === 'folders'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                Folders & Subfolders
              </button>
            </div>
          </div>

          {actionNotice && (
            <div className="flex items-center justify-between gap-3 text-sm text-[#1E4D3B] bg-[#1E4D3B]/10 border border-[#1E4D3B]/20 rounded-lg px-4 py-2.5">
              <span>{actionNotice}</span>
              <button
                type="button"
                onClick={() => setActionNotice('')}
                aria-label="Dismiss notice"
                className="text-[#1E4D3B] hover:opacity-75"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Sub-tab 1: Delete Photos */}
          {deleteSubTab === 'photos' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Filter photos by folder"
                    value={deleteFilterFolderId}
                    onChange={(e) => {
                      setDeleteFilterFolderId(e.target.value);
                      setDeleteFilterSubfolderId('ALL');
                    }}
                    className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#1E4D3B]"
                  >
                    <option value="ALL">All Categories</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter photos by subfolder"
                    value={deleteFilterSubfolderId}
                    onChange={(e) => setDeleteFilterSubfolderId(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#1E4D3B]"
                  >
                    <option value="ALL">All Subfolders</option>
                    {deleteFilterSubfolders.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {filteredDeletePhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedPhotoIds.length === filteredDeletePhotos.length) {
                          setSelectedPhotoIds([]);
                        } else {
                          setSelectedPhotoIds(filteredDeletePhotos.map((p) => p.id));
                        }
                      }}
                      className="px-3 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {selectedPhotoIds.length === filteredDeletePhotos.length
                        ? 'Deselect All'
                        : 'Select All Visible'}
                    </button>
                  )}

                  {selectedPhotoIds.length > 0 && (
                    <button
                      type="button"
                      disabled={busyId === 'batch_photos'}
                      onClick={handleDeleteSelectedPhotos}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {busyId === 'batch_photos'
                          ? 'Deleting...'
                          : `Delete Selected (${selectedPhotoIds.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {filteredDeletePhotos.length === 0 ? (
                <p className="text-sm text-[#57534E] py-10 text-center">
                  No photographs match this filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {filteredDeletePhotos.map((photo) => {
                    const isChecked = selectedPhotoIds.includes(photo.id);
                    const isDeleting = busyId === photo.id;
                    return (
                      <article
                        key={photo.id}
                        className={`rounded-xl overflow-hidden border bg-[#FAF9F6] transition-colors ${
                          isChecked ? 'border-red-600 ring-1 ring-red-600' : 'border-[#E7E5E0]'
                        }`}
                      >
                        <div className="relative aspect-[4/3] bg-[#F3F1EC]">
                          <img
                            src={photo.thumbnailDataUrl || photo.imageDataUrl}
                            alt={photo.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <label className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/95 text-xs font-medium text-[#18181B] cursor-pointer shadow-sm">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedPhotoIds((prev) => [...prev, photo.id]);
                                } else {
                                  setSelectedPhotoIds((prev) =>
                                    prev.filter((id) => id !== photo.id)
                                  );
                                }
                              }}
                              className="accent-red-700"
                            />
                            <span>Select</span>
                          </label>
                        </div>

                        <div className="p-3.5 space-y-3">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#18181B] truncate">
                              {photo.title}
                            </h3>
                            <p className="text-xs text-[#57534E] truncate">
                              {photo.folderName} · {photo.subfolderName}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteSinglePhoto(photo.id)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isDeleting ? 'Deleting...' : 'Delete Photo'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sub-tab 2: Delete Profiles */}
          {deleteSubTab === 'profiles' && (
            <div className="space-y-4">
              {profiles.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Users className="w-8 h-8 text-[#57534E] mx-auto" aria-hidden="true" />
                  <p className="text-sm text-[#57534E]">No family profiles to manage.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {profiles.map((profile) => {
                    const isDeleting = busyId === profile.id;
                    return (
                      <article
                        key={profile.id}
                        className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={profile.photoDataUrl}
                            alt={profile.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-xl object-cover border border-[#E7E5E0] shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#18181B] truncate">
                              {profile.name}
                            </h3>
                            <p className="text-xs text-[#57534E] tabular-nums">
                              DOB: {formatBirthDate(profile.dateOfBirth)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDeleteProfile(profile)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sub-tab 3: Folders & Subfolders Management */}
          {deleteSubTab === 'folders' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#57534E]">
                  Deleting a folder or subfolder also deletes the photographs stored inside it.
                </p>
                <button
                  type="button"
                  disabled={busyId === 'restore_defaults'}
                  onClick={handleRestoreDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E4D3B] bg-[#1E4D3B]/10 hover:bg-[#1E4D3B]/15 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {busyId === 'restore_defaults' ? 'Restoring...' : 'Restore Default Folders'}
                  </span>
                </button>
              </div>

              <div className="space-y-4">
                {folders.map((folder) => {
                  const folderSubs = subfolders.filter((s) => s.folderId === folder.id);
                  const folderPhotosCount = photos.filter(
                    (p) => p.folderId === folder.id
                  ).length;

                  return (
                    <div
                      key={folder.id}
                      className="p-5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-display text-2xl font-semibold text-[#18181B]">
                            {folder.name}
                          </h3>
                          <p className="text-xs text-[#57534E] tabular-nums">
                            {folderSubs.length} subfolders · {folderPhotosCount} photos
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === folder.id}
                          onClick={() => handleDeleteFolder(folder)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{busyId === folder.id ? 'Deleting...' : 'Delete Folder'}</span>
                        </button>
                      </div>

                      {folderSubs.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[#E7E5E0]">
                          {folderSubs.map((sub) => {
                            const subCount = photos.filter(
                              (p) => p.subfolderId === sub.id
                            ).length;
                            return (
                              <div
                                key={sub.id}
                                className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-[#E7E5E0] rounded-lg"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#18181B] truncate">
                                    {sub.name}
                                  </p>
                                  <p className="text-xs text-[#57534E] tabular-nums">
                                    {subCount} photos
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={busyId === sub.id}
                                  onClick={() => handleDeleteSubfolder(sub)}
                                  aria-label={`Delete subfolder ${sub.name}`}
                                  className="p-2 text-red-700 hover:bg-red-50 rounded-md transition-colors shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
