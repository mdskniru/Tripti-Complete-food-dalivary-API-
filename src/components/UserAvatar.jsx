import { useState } from 'react';

/**
 * Reusable user avatar component with Google photo support,
 * referrerPolicy="no-referrer" for cross-origin avatars,
 * and automatic fallback to initials or default avatar icon on error/missing photo.
 */
export default function UserAvatar({
  user,
  src,
  name,
  className = 'h-9 w-9 rounded-full',
  textClassName = 'text-sm font-bold',
  alt,
}) {
  const [imageError, setImageError] = useState(false);

  const photoURL = src || user?.photoURL;
  const displayName = name || user?.name || user?.email || 'User';
  const initial = displayName.trim().charAt(0).toUpperCase();
  const isAlphanumeric = /^[A-Z0-9]$/i.test(initial);

  // If photoURL exists, is non-empty, and has not encountered a load error
  if (photoURL && typeof photoURL === 'string' && photoURL.trim() !== '' && !imageError) {
    return (
      <img
        src={photoURL}
        alt={alt || displayName}
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        className={`${className} object-cover`}
        onError={() => setImageError(true)}
      />
    );
  }

  // Fallback: Display user's initial or standard avatar icon
  return (
    <span
      className={`grid place-items-center bg-brand-100 text-brand-700 select-none ${className} ${textClassName}`}
      aria-label={displayName}
      title={displayName}
    >
      {isAlphanumeric ? (
        initial
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-1/2 w-1/2 text-brand-600"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"
            clipRule="evenodd"
          />
        </svg>
      )}
    </span>
  );
}
