import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical } from 'lucide-react';

export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`chip border-amber-400/40 bg-amber-400/10 text-amber-300 ${className}`}
      title="Contenido de demostración: reemplazalo desde el panel de administración"
    >
      <FlaskConical className="h-3 w-3" /> Demo
    </span>
  );
}

/** Aparición suave al entrar en pantalla. */
export function FadeIn({
  children,
  delay = 0,
  y = 24,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px 80px 0px' }}
      transition={{ duration: 0.4, delay: Math.min(delay, 0.1), ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  children,
  align = 'center',
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  align?: 'center' | 'left';
}) {
  return (
    <FadeIn className={`mb-10 sm:mb-14 ${align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}`}>
      <div className={`mb-4 flex items-center gap-3 ${align === 'center' ? 'justify-center' : ''}`}>
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-neon" />
        <span className="eyebrow">{eyebrow}</span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-neon" />
      </div>
      <h2 className="section-title">{title}</h2>
      {children && <div className="mt-4 text-sm leading-relaxed text-snow/60 sm:text-base">{children}</div>}
    </FadeIn>
  );
}
