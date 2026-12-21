import { Trophy as TrophyIcon } from 'lucide-react';

/**
 * Logo del canal. Se toma automáticamente de src/assets/logo.(webp|png|svg) si existe.
 * Vite lo incluye en el build con un nombre con hash (caché de larga duración).
 * Si todavía no hay logo, se muestra el ícono de trofeo.
 */
const found = import.meta.glob('../assets/logo.{webp,png,svg}', { eager: true, import: 'default', query: '?url' }) as Record<
  string,
  string
>;
// Prioridad: webp > png > svg
export const LOGO_URL: string | null =
  found['../assets/logo.webp'] ?? found['../assets/logo.png'] ?? found['../assets/logo.svg'] ?? null;

export default function BrandLogo({
  className = 'h-9',
  framed = true,
  alt = 'LuKaQuu',
}: {
  className?: string;
  /** Sombra suave para separarlo del fondo (barra de navegación / footer). */
  framed?: boolean;
  alt?: string;
}) {
  if (LOGO_URL) {
    return (
      <img
        src={LOGO_URL}
        alt={alt}
        decoding="async"
        width={512}
        height={319}
        className={`${className} w-auto shrink-0 object-contain ${framed ? 'drop-shadow-[0_2px_6px_rgba(0,0,0,.45)]' : ''}`}
      />
    );
  }
  return (
    <span
      className={`${className} grid aspect-square shrink-0 place-items-center rounded-xl border border-neon/40 bg-brand/20 text-neon`}
      aria-label={alt}
    >
      <TrophyIcon className="h-1/2 w-1/2" />
    </span>
  );
}
