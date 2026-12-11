import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { PublicGalleryPortal } from './components/PublicGalleryPortal';
import { SpecialPortal } from './components/SpecialPortal';
import { WelcomeEntry } from './components/WelcomeEntry';
import {
  ensureStarterArchive,
  fetchFolders,
  fetchPhotos,
  fetchProfiles,
  fetchSubfolders,
  FIRESTORE_UPGRADE_URL,
  INITIAL_FOLDERS,
  INITIAL_PHOTOS,
  INITIAL_SUBFOLDERS,
  isQuotaExceededError,
} from './lib/familyDb';
import type {
  ActiveSection,
  EventFolder,
  EventSubfolder,
  FamilyPhoto,
  FamilyProfile,
} from './types';

const VISITOR_REGISTERED_KEY = 'my_family_visitor_registered';
const SPECIAL_PORTAL_KEY = 'my_family_special_unlocked';

function FamilyArchiveApp() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('welcome');
  const [hasVisitedBefore, setHasVisitedBefore] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VISITOR_REGISTERED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isSpecialUnlocked, setIsSpecialUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPECIAL_PORTAL_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Initialize immediately with starter folders/subfolders/photos so the UI opens instantaneously
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [folders, setFolders] = useState<EventFolder[]>(INITIAL_FOLDERS);
  const [subfolders, setSubfolders] = useState<EventSubfolder[]>(INITIAL_SUBFOLDERS);
  const [photos, setPhotos] = useState<FamilyPhoto[]>(INITIAL_PHOTOS);
  const [quotaReached, setQuotaReached] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [dismissNotice, setDismissNotice] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadInitialData() {
      const [profilesRes, foldersRes, subfoldersRes, photosRes] = await Promise.allSettled([
        fetchProfiles(60),
        fetchFolders(40),
        fetchSubfolders(100),
        fetchPhotos(60),
      ]);

      if (!mounted) return;

      if (foldersRes.status === 'fulfilled' && foldersRes.value.length === 0) {
        try {
          await ensureStarterArchive();
        } catch (err) {
          if (mounted && isQuotaExceededError(err)) {
            setQuotaReached(true);
          }
        }
      }

      let sawQuotaError = false;
      let firstNonQuotaError: string | null = null;

      if (profilesRes.status === 'fulfilled') {
        setProfiles(profilesRes.value);
      } else if (isQuotaExceededError(profilesRes.reason)) {
        sawQuotaError = true;
      } else if (profilesRes.reason instanceof Error) {
        firstNonQuotaError = profilesRes.reason.message;
      }

      if (foldersRes.status === 'fulfilled' && foldersRes.value.length > 0) {
        setFolders(foldersRes.value);
      } else if (foldersRes.status === 'rejected') {
        if (isQuotaExceededError(foldersRes.reason)) sawQuotaError = true;
        else if (!firstNonQuotaError && foldersRes.reason instanceof Error) {
          firstNonQuotaError = foldersRes.reason.message;
        }
      }

      if (subfoldersRes.status === 'fulfilled' && subfoldersRes.value.length > 0) {
        setSubfolders(subfoldersRes.value);
      } else if (subfoldersRes.status === 'rejected' && isQuotaExceededError(subfoldersRes.reason)) {
        sawQuotaError = true;
      }

      if (photosRes.status === 'fulfilled' && photosRes.value.length > 0) {
        setPhotos(photosRes.value);
      } else if (photosRes.status === 'rejected' && isQuotaExceededError(photosRes.reason)) {
        sawQuotaError = true;
      }

      if (sawQuotaError) {
        setQuotaReached(true);
      } else if (firstNonQuotaError) {
        setDbError(firstNonQuotaError);
      }
    }

    void loadInitialData();

    return () => {
      mounted = false;
    };
  }, []);

  const handleRegistered = (createdProfile: FamilyProfile) => {
    setProfiles((prev) => [createdProfile, ...prev]);
    try {
      localStorage.setItem(VISITOR_REGISTERED_KEY, '1');
    } catch {
      // ignore storage quota error
    }
    setHasVisitedBefore(true);
    setActiveSection('folders');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (section: ActiveSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUnlockSpecial = () => {
    try {
      sessionStorage.setItem(SPECIAL_PORTAL_KEY, '1');
    } catch {
      // ignore storage error
    }
    setIsSpecialUnlocked(true);
  };

  const handleLockSpecial = () => {
    try {
      sessionStorage.removeItem(SPECIAL_PORTAL_KEY);
    } catch {
      // ignore storage error
    }
    setIsSpecialUnlocked(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18181B]">
      <Header
        activeSection={activeSection}
        onNavigate={handleNavigate}
        isSpecialUnlocked={isSpecialUnlocked}
      />

      <main className="flex-1">
        {quotaReached && !dismissNotice && (
          <div className="max-w-[1280px] mx-auto px-6 pt-6">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-medium">
                  Daily Firebase free-tier read quota reached for today.
                </p>
                <p className="text-xs text-amber-800">
                  Saved cloud photos will resume automatically when the quota resets at midnight
                  Pacific, or you can upgrade your Firebase database plan:{' '}
                  <a
                    href={FIRESTORE_UPGRADE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium"
                  >
                    Open Firebase Database Console
                  </a>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDismissNotice(true)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {dbError && !quotaReached && !dismissNotice && (
          <div className="max-w-[1280px] mx-auto px-6 pt-6">
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-4">
              <span className="truncate">{dbError}</span>
              <button
                type="button"
                onClick={() => setDismissNotice(true)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {activeSection === 'welcome' ? (
          <WelcomeEntry
            profiles={profiles}
            hasVisitedBefore={hasVisitedBefore}
            onRegistered={handleRegistered}
            onExploreGallery={() => handleNavigate('folders')}
            onViewAllProfiles={() => handleNavigate('profiles')}
          />
        ) : activeSection === 'special' ? (
          <SpecialPortal
            isUnlocked={isSpecialUnlocked}
            onUnlock={handleUnlockSpecial}
            onLock={handleLockSpecial}
            folders={folders}
            subfolders={subfolders}
            photos={photos}
            profiles={profiles}
            onFolderCreated={(folder) => setFolders((prev) => [...prev, folder])}
            onSubfolderCreated={(sub) => setSubfolders((prev) => [...prev, sub])}
            onPhotosUploaded={(newPhotos) =>
              setPhotos((prev) => [...newPhotos, ...prev])
            }
            onPhotosDeleted={(deletedIds) =>
              setPhotos((prev) => prev.filter((p) => !deletedIds.includes(p.id)))
            }
            onProfileDeleted={(profileId) =>
              setProfiles((prev) => prev.filter((p) => p.id !== profileId))
            }
            onSubfolderDeleted={(subfolderId) => {
              setSubfolders((prev) => prev.filter((s) => s.id !== subfolderId));
              setPhotos((prev) => prev.filter((p) => p.subfolderId !== subfolderId));
            }}
            onFolderDeleted={(folderId) => {
              setFolders((prev) => prev.filter((f) => f.id !== folderId));
              setSubfolders((prev) => prev.filter((s) => s.folderId !== folderId));
              setPhotos((prev) => prev.filter((p) => p.folderId !== folderId));
            }}
            onDefaultsRestored={() => {
              setFolders((prev) => {
                const existingIds = new Set(prev.map((f) => f.id));
                const missing = INITIAL_FOLDERS.filter((f) => !existingIds.has(f.id));
                return [...prev, ...missing].sort((a, b) => a.sortOrder - b.sortOrder);
              });
              setSubfolders((prev) => {
                const existingIds = new Set(prev.map((s) => s.id));
                const missing = INITIAL_SUBFOLDERS.filter((s) => !existingIds.has(s.id));
                return [...prev, ...missing];
              });
            }}
          />
        ) : (
          <PublicGalleryPortal
            folders={folders}
            subfolders={subfolders}
            photos={photos}
            profiles={profiles}
            initialTab={
              activeSection === 'profiles'
                ? 'profiles'
                : activeSection === 'gallery'
                  ? 'gallery'
                  : 'folders'
            }
            onOpenSpecialPortal={() => handleNavigate('special')}
          />
        )}
      </main>

      <footer className="border-t border-[#E7E5E0] mt-16">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/family_logo_83a9a057.png"
              alt="My Family logo"
              className="w-7 h-7 object-contain rounded-md bg-white p-0.5 border border-[#E7E5E0] shrink-0"
            />
            <span className="font-display text-lg font-semibold text-[#18181B]">My Family</span>
            <span aria-hidden="true">·</span>
            <span>Private Family Photograph & Profile Archive</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('welcome')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              Welcome
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('folders')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              Folders
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('profiles')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              Profiles Folder
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('special')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              Special Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FamilyArchiveApp />
    </ErrorBoundary>
  );
}
