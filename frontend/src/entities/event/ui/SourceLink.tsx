import { ExternalLink } from 'lucide-react';

import { cn } from '@/shared/lib';

interface SourceLinkProps {
  source: { name: string; url?: string };
  className?: string;
}

/** Ссылка на саму новость: «Читать на 24.kg». Если адреса нет (новость ввели вручную) — просто источник. */
export function SourceLink({ source, className }: SourceLinkProps) {
  if (!source.url) return <span className={className}>{source.name}</span>;
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xs text-yellow underline decoration-yellow/30 underline-offset-4 transition-colors duration-150',
        'hover:text-yellow-hover hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
        className,
      )}
    >
      Читать на {source.name}
      <ExternalLink aria-hidden className="size-3 flex-none" />
      <span className="sr-only">(откроется в новой вкладке)</span>
    </a>
  );
}
