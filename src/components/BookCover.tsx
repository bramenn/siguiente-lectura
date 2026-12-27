import { useEffect, useState } from 'react';

interface Props {
  cover: string | null;
  title: string;
  authors?: string[];
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const FALLBACK_TONES = ['emerald', 'terracotta', 'burgundy', 'navy', 'ochre'] as const;

function toneForTitle(title: string) {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length];
}

/** Portada con imagen local y respaldo tipográfico si algo falla. */
export function BookCover({ cover, title, authors, size = 'md', className = '' }: Props) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [cover]);

  const initials = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 3)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const tone = toneForTitle(title);

  return (
    <div className={`cover cover--${size} ${className}`} aria-hidden="true">
      {cover && !failed ? (
        <img src={cover} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />
      ) : (
        <div className={`cover__fallback cover__fallback--${tone}`}>
          <span className="cover__initials">{initials || '?'}</span>
          <span className="cover__fallback-title">{title}</span>
          {authors?.[0] && <span className="cover__fallback-author">{authors[0]}</span>}
        </div>
      )}
      <span className="cover__spine" />
    </div>
  );
}
