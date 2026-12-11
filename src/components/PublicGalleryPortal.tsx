import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  Images,
  Users,
  X,
} from 'lucide-react';
import type {
  EventFolder,
  EventSubfolder,
  FamilyPhoto,
  FamilyProfile,
} from '../types';

interface PublicGalleryPortalProps {
  folders: EventFolder[];
  subfolders: EventSubfolder[];
  photos: FamilyPhoto[];
  profiles: FamilyProfile[];
  initialTab?: 'folders' | 'gallery' | 'profiles';
  onOpenSpecialPortal: () => void;
}

function formatBirthDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function PublicGalleryPortal({
  folders,
  subfolders,
  photos,
  profiles,
  initialTab = 'folders',
  onOpenSpecialPortal,
}: PublicGalleryPortalProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'PROFILES' | 'ALL'>(
    initialTab === 'profiles' ? 'PROFILES' : initialTab === 'gallery' ? 'ALL' : 'ALL'
  );
  const [selectedSubfolderId, setSelectedSubfolderId] = useState<string>('ALL');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (initialTab === 'profiles') {
      setSelectedFolderId('PROFILES');
      setSelectedSubfolderId('ALL');
    } else if (initialTab === 'gallery') {
      setSelectedFolderId('ALL');
      setSelectedSubfolderId('ALL');
    }
  }, [initialTab]);

  useEffect(() => {
    if (
      selectedFolderId !== 'ALL' &&
      selectedFolderId !== 'PROFILES' &&
      !folders.some((f) => f.id === selectedFolderId)
    ) {
      setSelectedFolderId('ALL');
      setSelectedSubfolderId('ALL');
    }
  }, [folders, selectedFolderId]);

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === selectedFolderId) || null,
    [folders, selectedFolderId]
  );

  const visibleSubfolders = useMemo(() => {
    if (selectedFolderId === 'ALL' || selectedFolderId === 'PROFILES') {
      return [];
    }
    return subfolders.filter((s) => s.folderId === selectedFolderId);
  }, [subfolders, selectedFolderId]);

  const visiblePhotos = useMemo(() => {
    if (selectedFolderId === 'PROFILES') return [];
    return photos.filter((p) => {
      if (selectedFolderId !== 'ALL' && p.folderId !== selectedFolderId) {
        return false;
      }
      if (selectedSubfolderId !== 'ALL' && p.subfolderId !== selectedSubfolderId) {
        return false;
      }
      return true;
    });
  }, [photos, selectedFolderId, selectedSubfolderId]);

  const activePhoto =
    lightboxIndex !== null && visiblePhotos[lightboxIndex] ? visiblePhotos[lightboxIndex] : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, visiblePhotos.length)
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + visiblePhotos.length) % Math.max(1, visiblePhotos.length)
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, visiblePhotos.length]);

  const handleSelectFolder = (folderId: string | 'PROFILES' | 'ALL') => {
    setSelectedFolderId(folderId);
    setSelectedSubfolderId('ALL');
    setLightboxIndex(null);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 md:py-14 space-y-14">
      {/* Main Folders & Public Profiles Folder Overview */}
      <section aria-labelledby="folders-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E5E0] pb-5">
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-1">
              Public View Portal · Family Collections
            </p>
            <h2
              id="folders-heading"
              className="font-display text-3xl sm:text-4xl font-semibold text-[#18181B]"
            >
              Folders & Albums
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#57534E] tabular-nums">
            <span>{folders.length} Event Folders</span>
            <span aria-hidden="true">·</span>
            <span>{subfolders.length} Subfolders</span>
            <span aria-hidden="true">·</span>
            <span>{photos.length} Photographs</span>
            <span aria-hidden="true">·</span>
            <span>{profiles.length} Profiles</span>
          </div>
        </div>

        {/* Interactive Folder Cards: Event Folders + Family Profiles Folder */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {folders.map((folder) => {
            const folderPhotoCount = photos.filter((p) => p.folderId === folder.id).length;
            const folderSubCount = subfolders.filter((s) => s.folderId === folder.id).length;
            const isSelected = selectedFolderId === folder.id;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => handleSelectFolder(folder.id)}
                className={`group text-left rounded-2xl overflow-hidden bg-white border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] ${
                  isSelected
                    ? 'border-[#1E4D3B] ring-1 ring-[#1E4D3B]'
                    : 'border-[#E7E5E0] hover:border-[#1E4D3B]/50'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F1EC]">
                  <img
                    src={folder.coverImage}
                    alt={folder.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-[#18181B] truncate">
                      {folder.name}
                    </h3>
                    {isSelected ? (
                      <FolderOpen className="w-4 h-4 text-[#1E4D3B] shrink-0" aria-hidden="true" />
                    ) : (
                      <Folder className="w-4 h-4 text-[#57534E] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                    {folder.description}
                  </p>
                  <div className="pt-2 flex items-center gap-2 text-xs text-[#57534E] tabular-nums">
                    <span>{folderSubCount} subfolders</span>
                    <span aria-hidden="true">·</span>
                    <span>{folderPhotoCount} photos</span>
                  </div>
                </div>
              </button>
            );
          })}

          {/* Dedicated Family Profiles Folder inside Public View Portal */}
          <button
            type="button"
            onClick={() => handleSelectFolder('PROFILES')}
            className={`group text-left rounded-2xl overflow-hidden bg-white border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] ${
              selectedFolderId === 'PROFILES'
                ? 'border-[#1E4D3B] ring-1 ring-[#1E4D3B]'
                : 'border-[#E7E5E0] hover:border-[#1E4D3B]/50'
            }`}
          >
            <div className="aspect-[4/3] w-full bg-[#F3F1EC] p-4 flex items-center justify-center">
              {profiles.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 w-full h-full">
                  {profiles.slice(0, 4).map((prof) => (
                    <div
                      key={prof.id}
                      className="rounded-lg overflow-hidden bg-white border border-[#E7E5E0]"
                    >
                      <img
                        src={prof.photoDataUrl}
                        alt={prof.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center text-[#57534E]">
                  <Users className="w-8 h-8 mb-2 text-[#1E4D3B]" aria-hidden="true" />
                  <span className="text-xs font-medium">Registered Profiles</span>
                </div>
              )}
            </div>
            <div className="p-5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-2xl font-semibold text-[#18181B] truncate">
                  Family Profiles
                </h3>
                <Users
                  className={`w-4 h-4 shrink-0 ${
                    selectedFolderId === 'PROFILES' ? 'text-[#1E4D3B]' : 'text-[#57534E]'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                Directory of every family member who registered their portrait and date of birth.
              </p>
              <div className="pt-2 flex items-center gap-2 text-xs text-[#57534E] tabular-nums">
                <span>{profiles.length} saved profiles</span>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Active View: Either Profiles Folder OR Selected Folder/Subfolder Photo Gallery */}
      {selectedFolderId === 'PROFILES' ? (
        <section aria-labelledby="profiles-folder-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E5E0] pb-4">
            <div>
              <button
                type="button"
                onClick={() => handleSelectFolder('ALL')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4D3B] hover:underline mb-2 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to all photographs</span>
              </button>
              <h2
                id="profiles-folder-heading"
                className="font-display text-3xl font-semibold text-[#18181B]"
              >
                Family Profiles Directory
              </h2>
            </div>
            <p className="text-xs text-[#57534E] tabular-nums">
              {profiles.length} {profiles.length === 1 ? 'member' : 'members'} saved permanently
            </p>
          </div>

          {profiles.length === 0 ? (
            <div className="bg-white border border-[#E7E5E0] rounded-2xl p-12 text-center space-y-2">
              <Users className="w-8 h-8 text-[#57534E] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-2xl font-semibold text-[#18181B]">
                No family profiles yet
              </h3>
              <p className="text-sm text-[#57534E] max-w-md mx-auto">
                Visit the Welcome screen to register your name, portrait photograph, and date of
                birth.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {profiles.map((profile) => (
                <article
                  key={profile.id}
                  className="bg-white border border-[#E7E5E0] rounded-2xl p-5 flex items-center gap-4"
                >
                  <div className="w-24 h-24 rounded-xl overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0] shrink-0">
                    <img
                      src={profile.photoDataUrl}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-lg font-semibold text-[#18181B] truncate">
                      {profile.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{formatBirthDate(profile.dateOfBirth)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section aria-labelledby="gallery-grid-heading" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E5E0] pb-4">
            <div>
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => handleSelectFolder('ALL')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4D3B] hover:underline mb-2 whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View all folders</span>
                </button>
              )}
              <h2
                id="gallery-grid-heading"
                className="font-display text-3xl font-semibold text-[#18181B]"
              >
                {activeFolder ? activeFolder.name : 'All Family Photographs'}
              </h2>
              <p className="text-sm text-[#57534E] mt-1">
                {activeFolder
                  ? activeFolder.description
                  : 'Browse moments across every family event folder and subfolder.'}
              </p>
            </div>

            <div className="flex items-center gap-2 p-1 bg-[#F3F1EC] rounded-lg self-start md:self-auto">
              <button
                type="button"
                onClick={() => handleSelectFolder('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedFolderId === 'ALL'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                All Photos ({photos.length})
              </button>
              {folders.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSelectFolder(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedFolderId === f.id
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#57534E] hover:text-[#18181B]'
                  }`}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </div>

          {/* Subfolders Navigation Row when viewing a specific Event Folder */}
          {activeFolder && (
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#57534E]">
                Subfolders inside {activeFolder.name}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSubfolderId('ALL')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    selectedSubfolderId === 'ALL'
                      ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                      : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#1E4D3B]/60'
                  }`}
                >
                  All in {activeFolder.name}
                </button>
                {visibleSubfolders.map((sub) => {
                  const subCount = photos.filter((p) => p.subfolderId === sub.id).length;
                  const active = selectedSubfolderId === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubfolderId(sub.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                          : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#1E4D3B]/60'
                      }`}
                    >
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{sub.name}</span>
                      <span className="opacity-75 tabular-nums">({subCount})</span>
                    </button>
                  );
                })}
                {visibleSubfolders.length === 0 && (
                  <span className="text-xs text-[#57534E]">
                    No subfolders created yet in this category.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Photo Masonry/Grid (Public View — strictly no Add Photos button here) */}
          {visiblePhotos.length === 0 ? (
            <div className="bg-white border border-[#E7E5E0] rounded-2xl p-12 text-center space-y-3">
              <Images className="w-8 h-8 text-[#57534E] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-2xl font-semibold text-[#18181B]">
                No photographs in this folder yet
              </h3>
              <p className="text-sm text-[#57534E] max-w-md mx-auto">
                New photographs and subfolders can be uploaded exclusively inside the Special
                Portal.
              </p>
              <button
                type="button"
                onClick={onOpenSpecialPortal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1E4D3B] bg-[#1E4D3B]/10 hover:bg-[#1E4D3B]/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Open Special Portal
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visiblePhotos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="group text-left bg-white border border-[#E7E5E0] rounded-2xl overflow-hidden hover:border-[#1E4D3B]/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F1EC]">
                    <img
                      src={photo.thumbnailDataUrl || photo.imageDataUrl}
                      alt={photo.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[#18181B] truncate">
                      {photo.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-[#57534E] truncate">
                      <span>{photo.folderName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{photo.subfolderName}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Fullscreen Lightbox Viewer */}
      {activePhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white">
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-medium truncate">
                  {activePhoto.title}
                </h3>
                <p className="text-xs text-white/75 flex items-center gap-2">
                  <span>{activePhoto.folderName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePhoto.subfolderName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {lightboxIndex + 1} / {visiblePhotos.length}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close photo viewer"
                className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative w-full flex items-center justify-center bg-black/40 rounded-2xl overflow-hidden">
              {visiblePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + visiblePhotos.length) % visiblePhotos.length
                    )
                  }
                  aria-label="Previous photograph"
                  className="absolute left-3 p-2.5 rounded-lg bg-black/60 hover:bg-black/80 text-white transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              <img
                src={activePhoto.imageDataUrl}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />

              {visiblePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % visiblePhotos.length)
                  }
                  aria-label="Next photograph"
                  className="absolute right-3 p-2.5 rounded-lg bg-black/60 hover:bg-black/80 text-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
