export interface AvatarOption {
  id: string;
  label: string;
  url: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'avatar-1', label: 'Noodle Foodie', url: '/images/avatars/avatar-1.jpg' },
  { id: 'avatar-2', label: 'Spice Explorer', url: '/images/avatars/avatar-2.jpg' },
  { id: 'avatar-3', label: 'Chef Shiba', url: '/images/avatars/avatar-3.jpg' },
  { id: 'avatar-4', label: 'Boba Beat', url: '/images/avatars/avatar-4.jpg' },
  { id: 'avatar-5', label: 'Pizza Cap', url: '/images/avatars/avatar-5.svg' },
  { id: 'avatar-6', label: 'Ramen Panda', url: '/images/avatars/avatar-6.svg' },
  { id: 'avatar-7', label: 'Boba Braids', url: '/images/avatars/avatar-7.svg' },
  { id: 'avatar-8', label: 'Momo Cat', url: '/images/avatars/avatar-8.svg' },
  { id: 'avatar-9', label: 'Jacket Vibes', url: '/images/avatars/avatar-9.jpg' },
  { id: 'avatar-10', label: 'Spice Dragon', url: '/images/avatars/avatar-10.jpg' },
];

/** Deterministic avatar picker so any teammate without a custom avatar always gets a cute zine avatar. */
export function getMemberAvatar(name: string, customUrl?: string | null): string {
  if (customUrl && customUrl.trim()) return customUrl;
  const key = (name || 'guest').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return AVATAR_OPTIONS[hash % AVATAR_OPTIONS.length].url;
}
