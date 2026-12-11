import { useRef, useState, type DragEvent } from 'react';
import { ArrowRight, Calendar, ImagePlus, UserCheck, Users } from 'lucide-react';
import { createProfile, DEFAULT_HERO_IMAGE } from '../lib/familyDb';
import { compressProfilePhoto } from '../lib/imageUtils';
import type { FamilyProfile } from '../types';

interface WelcomeEntryProps {
  profiles: FamilyProfile[];
  hasVisitedBefore: boolean;
  onRegistered: (profile: FamilyProfile) => void;
  onExploreGallery: () => void;
  onViewAllProfiles: () => void;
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

export function WelcomeEntry({
  profiles,
  hasVisitedBefore,
  onRegistered,
  onExploreGallery,
  onViewAllProfiles,
}: WelcomeEntryProps) {
  const [userToggledForm, setUserToggledForm] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoPreviewName, setPhotoPreviewName] = useState('');
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [heroLoaded, setHeroLoaded] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showRegistrationForm =
    userToggledForm !== null ? userToggledForm : !hasVisitedBefore || profiles.length === 0;
  const shouldDisplayProfilesAtStart = profiles.length > 0 && !showRegistrationForm;

  const handlePhotoFile = async (file: File) => {
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose an image file (JPG, PNG, or WebP) for your profile photo.');
      return;
    }
    try {
      const compressed = await compressProfilePhoto(file);
      setPhotoDataUrl(compressed);
      setPhotoPreviewName(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process the selected photo.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handlePhotoFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!dateOfBirth) {
      setErrorMsg('Please select your date of birth.');
      return;
    }
    if (!photoDataUrl) {
      setErrorMsg('Please upload or drop a profile photo.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createProfile(name, dateOfBirth, photoDataUrl);
      setName('');
      setDateOfBirth('');
      setPhotoDataUrl('');
      setPhotoPreviewName('');
      setUserToggledForm(false);
      onRegistered(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save registration. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10 md:py-14 space-y-14">
      {/* Dedicated Family Quotation positioned BEFORE the family photo */}
      <div className="max-w-4xl mx-auto text-center space-y-5 pt-2">
        <p className="text-xs font-medium tracking-wide text-[#57534E]">
          My Family Archive · Dedicated Across Generations
        </p>
        <blockquote className="font-display italic text-3xl sm:text-4xl md:text-[2.75rem] leading-[1.2] text-[#18181B] [text-wrap:balance]">
          “A family is a living archive of small, golden moments—where every laugh echoes across
          generations, and every photograph keeps a promise that we will always belong to one
          another.”
        </blockquote>
        <p className="text-sm text-[#57534E]">
          Preserving our gatherings, milestones, marriages, and the faces that make home feel
          eternal.
        </p>
      </div>

      {/* Beautiful Family Hero Photograph */}
      <div className="relative rounded-2xl overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0]">
        {heroLoaded ? (
          <img
            src={DEFAULT_HERO_IMAGE}
            alt="Three generations of our family laughing together in a sunlit garden courtyard"
            referrerPolicy="no-referrer"
            onError={() => setHeroLoaded(false)}
            className="w-full h-[320px] sm:h-[440px] lg:h-[540px] object-cover"
          />
        ) : (
          <div className="w-full h-[320px] sm:h-[440px] lg:h-[540px] bg-gradient-to-br from-[#F3F1EC] to-[#E7E5E0] flex flex-col items-center justify-center p-8 text-center">
            <Users className="w-10 h-10 text-[#1E4D3B] mb-3" aria-hidden="true" />
            <p className="font-display text-3xl text-[#18181B]">My Family Portrait</p>
          </div>
        )}
        <div className="bg-gradient-to-t from-black/75 via-black/30 to-transparent absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              My Family
            </h1>
            <p className="text-sm text-white/85 mt-1">
              Permanent photo keepsakes · Organized by Function, Milestone, and Marriage
            </p>
          </div>
          {profiles.length > 0 && (
            <button
              type="button"
              onClick={onExploreGallery}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white text-[#18181B] hover:bg-[#FAF9F6] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>Enter Family Gallery</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Starting Experience: Either Existing Registered Profiles OR New Visitor Registration */}
      {shouldDisplayProfilesAtStart ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E5E0] pb-6">
            <div>
              <p className="text-xs font-medium text-[#57534E] mb-1">
                Welcome Back · Registered Family Members
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#18181B]">
                Family Profiles ({profiles.length})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setUserToggledForm(true)}
                className="px-4 py-2.5 text-sm font-medium text-[#18181B] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Register New Member
              </button>
              <button
                type="button"
                onClick={onViewAllProfiles}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Open Profiles Folder
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {profiles.map((profile) => (
              <article
                key={profile.id}
                className="flex items-center gap-4 p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0]"
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F3F1EC] shrink-0 border border-[#E7E5E0]">
                  <img
                    src={profile.photoDataUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#18181B] truncate">
                    {profile.name}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-[#57534E] mt-1 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Born {formatBirthDate(profile.dateOfBirth)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium text-[#1E4D3B]">
                Family Sign-In & Archive Registration
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#18181B] [text-wrap:balance]">
                Add your profile to view the family album
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Every family visitor begins by registering their name, portrait photograph, and date
                of birth. Your profile is saved permanently in our family directory so everyone can
                celebrate birthdays and milestones together.
              </p>

              {profiles.length > 0 && (
                <div className="pt-4 border-t border-[#E7E5E0] space-y-3">
                  <p className="text-xs text-[#57534E] tabular-nums">
                    {profiles.length} {profiles.length === 1 ? 'member' : 'members'} already in the
                    family directory
                  </p>
                  <button
                    type="button"
                    onClick={() => setUserToggledForm(false)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1E4D3B] hover:underline whitespace-nowrap shrink-0"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Already registered? View all profiles</span>
                  </button>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-medium text-[#18181B] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-dob"
                    className="block text-sm font-medium text-[#18181B] mb-1.5"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg text-[#18181B] tabular-nums focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[#18181B] mb-1.5">
                  Profile Photograph (Drag & Drop or Browse)
                </span>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingPhoto(true);
                  }}
                  onDragLeave={() => setIsDraggingPhoto(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex flex-col sm:flex-row items-center gap-4 p-5 rounded-xl border border-dashed cursor-pointer transition-colors ${
                    isDraggingPhoto
                      ? 'border-[#1E4D3B] bg-[#1E4D3B]/5'
                      : 'border-[#D6D3CD] bg-[#FAF9F6] hover:border-[#1E4D3B]/60'
                  }`}
                >
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="Selected profile preview"
                      className="w-20 h-20 rounded-xl object-cover border border-[#E7E5E0] shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-[#F3F1EC] border border-[#E7E5E0] flex items-center justify-center shrink-0">
                      <ImagePlus className="w-6 h-6 text-[#57534E]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="text-center sm:text-left min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#18181B] truncate">
                      {photoPreviewName || 'Drop your portrait photo here, or click to select'}
                    </p>
                    <p className="text-xs text-[#57534E] mt-1">
                      JPG, PNG, or WebP · Automatically sized for instant archival saving
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handlePhotoFile(file);
                    }}
                  />
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {isSubmitting ? 'Saving Profile...' : 'Register & Enter Archive'}
                </button>
                <span className="text-xs text-[#57534E]">
                  Saved permanently to My Family directory
                </span>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
