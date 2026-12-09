'use client';

import { useQuery } from '@tanstack/react-query';

import { pipelineQueries } from '@/entities/pipeline';
import { detectApiSource } from '@/shared/api';
import { cn, formatTime } from '@/shared/lib';
import { Badge } from '@/shared/ui';

/** Когда обновились данные, работает ли LLM и демо ли это. */
export function DataStatus({ className }: { className?: string }) {
  const { data: pipeline } = useQuery(pipelineQueries.status());
  const { data: source } = useQuery({
    queryKey: ['api-source'],
    queryFn: detectApiSource,
    staleTime: Infinity,
  });
  return (
    <div className={cn('flex flex-col gap-3 text-caption text-gray-500', className)}>
      {pipeline ? (
        <>
          <span>Данные обновлены в {formatTime(pipeline.at)}</span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn(
                'size-1.5 rounded-pill',
                pipeline.llmAvailable ? 'bg-norma' : 'bg-avariya',
              )}
            />
            {pipeline.llmAvailable ? 'LLM на связи' : 'LLM недоступна, работают правила'}
          </span>
        </>
      ) : null}
      {source === 'mock' ? (
        <Badge status="pending" className="self-start">
          Демо-данные
        </Badge>
      ) : null}
    </div>
  );
}
