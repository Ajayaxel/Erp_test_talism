import { useEffect, useState } from 'react';
import { getInitials, resolveAssetUrl } from '../../utils/formatters';

const SIZE_CLASSES = {
  xs: 'h-4 w-4 text-[9px]',
  sm: 'h-5 w-5 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-9 w-9 text-xs',
  xl: 'h-10 w-10 text-xs',
  '2xl': 'h-11 w-11 text-sm',
  '3xl': 'h-24 w-24 text-2xl font-bold',
};

const TONE_CLASSES = {
  soft: 'bg-accent-soft text-lavender-strong',
  brand: 'bg-brand text-surface',
};

export function Avatar({
  user = null,
  name,
  avatarUrl,
  size = 'md',
  tone = 'soft',
  className = '',
  alt,
}) {
  const displayName = name ?? user?.name ?? '';
  const resolvedUrl = resolveAssetUrl(avatarUrl ?? user?.avatarUrl ?? '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedUrl]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.soft;

  if (resolvedUrl && !failed) {
    return (
      <img
        src={resolvedUrl}
        alt={alt || displayName || 'User avatar'}
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full border border-subtle object-cover ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeClass} ${toneClass} ${className}`}
    >
      {getInitials(displayName)}
    </div>
  );
}
