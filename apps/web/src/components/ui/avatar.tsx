import { clsx } from 'clsx';

interface AvatarProps {
  name?: string;
  src?: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const sizes = { xs: 'h-5 w-5 text-[10px]', sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-11 w-11 text-base' };

function initials(name?: string) {
  if (!name) return '?';
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

const colors = [
  'bg-violet-400', 'bg-sky-400', 'bg-emerald-400',
  'bg-amber-400', 'bg-rose-400', 'bg-indigo-400',
];

function colorForName(name?: string) {
  if (!name) return colors[0];
  const code = name.charCodeAt(0) + (name.charCodeAt(1) ?? 0);
  return colors[code % colors.length];
}

export function Avatar({ name, src, avatarUrl, size = 'md' }: AvatarProps) {
  const imageSrc = src ?? avatarUrl;
  if (imageSrc) {
    return (
      <img
        src={imageSrc}
        alt={name ?? ''}
        className={clsx('rounded-full object-cover', sizes[size])}
      />
    );
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center rounded-full text-white font-semibold',
        colorForName(name),
        sizes[size],
      )}
    >
      {initials(name)}
    </span>
  );
}
