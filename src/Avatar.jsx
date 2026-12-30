import { C } from './theme'

// ─── Avatar (image OU initiales) ─────────────────────────────────
export function Avatar({ profile, size = 48, ringColor, ringWidth = 2, className = '' }) {
  const url = profile?.avatar_url;
  const initial = (profile?.full_name || '?').charAt(0).toUpperCase();
  const fontSize = Math.round(size * 0.4);
  const style = {
    width: size, height: size,
    borderRadius: '50%',
    background: url ? C.surface2 : 'linear-gradient(145deg, #323848 0%, #171A23 70%)',
    color: C.text,
    fontWeight: 700,
    fontStretch: '122%',
    fontSize,
    border: ringColor ? `${ringWidth}px solid ${ringColor}` : 'none',
    overflow: 'hidden',
    flexShrink: 0,
  };
  if (url) {
    return (
      <div style={style} className={`flex items-center justify-center ${className}`}>
        <img src={url} alt={profile?.full_name || 'avatar'}
          loading="lazy" decoding="async"
          className="w-full h-full object-cover"
          onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </div>
    );
  }
  return (
    <div style={style} className={`flex items-center justify-center ${className}`}>
      {initial}
    </div>
  );
}
