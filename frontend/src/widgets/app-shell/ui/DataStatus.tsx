'use client';

import { useQuery } from '@tanstack/react-query';

import { assessorStatus, pipelineQueries } from '@/entities/pipeline';
import { detectApiSource } from '@/shared/api';
import { cn, formatDay, formatTime } from '@/shared/lib';
import { Badge } from '@/shared/ui';

/** Когда обновились данные, кто оценивает новости и живой ли это сервер. */
export function DataStatus({ className }: { className?: string }) {
  const { data: pipeline } = useQuery(pipelineQueries.status());
  const { data: source } = useQuery({
    queryKey: ['api-source'],
    queryFn: detectApiSource,
    staleTime: Infinity,
  });
  // Снимок готов заранее: кто его оценивал, написано в «Источниках», а здесь речь о работе сейчас
  const assessor = pipeline && source === 'http' ? assessorStatus(pipeline) : null;
  return (
    <div className={cn('flex flex-col gap-3 text-caption text-gray-500', className)}>
      {pipeline ? (
        <>
          <span>Данные обновлены в {formatTime(pipeline.at)}</span>
          {assessor ? (
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn('size-1.5 rounded-pill', assessor.isReady ? 'bg-norma' : 'bg-yellow')}
              />
              {assessor.label}
            </span>
          ) : null}
        </>
      ) : null}
      {source === 'snapshot' && pipeline ? (
        <Badge status="pending" className="self-start">
          Снимок данных, {formatDay(pipeline.at)}
        </Badge>
      ) : null}
    </div>
  );
}
