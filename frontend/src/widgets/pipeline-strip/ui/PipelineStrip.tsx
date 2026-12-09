'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  PIPELINE_STAGES,
  pipelineQueries,
  SOURCE_STATUS_LABELS,
  type PipelineStatus,
  type SourceStatus,
} from '@/entities/pipeline';
import { cn, formatAgo, formatNumber, plural } from '@/shared/lib';
import { Badge, CrossCell, CrossGrid, SectionTitle, Skeleton, Tag } from '@/shared/ui';

const STATUS_DOT: Record<SourceStatus, string> = {
  ok: 'bg-norma',
  delayed: 'bg-yellow',
  down: 'bg-avariya',
};

/** Три слоя системы с живыми цифрами: сбор → обработка → выход. */
export function PipelineStrip() {
  const { data } = useQuery(pipelineQueries.status());

  return (
    <section aria-labelledby="pipeline-title">
      <SectionTitle
        onDark
        aside={
          data ? (
            <span className="text-caption text-gray-500">Обновлено {formatAgo(data.at)}</span>
          ) : null
        }
      >
        <span id="pipeline-title">Как система получила эти данные</span>
      </SectionTitle>

      <CrossGrid tone="dark" className="mt-(--gutter)" minHeight="16rem">
        <CrossCell span={2}>
          <Stage index={0} arrow>
            {data ? <Collect status={data} /> : <StageSkeleton />}
          </Stage>
        </CrossCell>
        <CrossCell span={2}>
          <Stage index={1} arrow>
            {data ? <Process status={data} /> : <StageSkeleton />}
          </Stage>
        </CrossCell>
        <CrossCell span={2}>
          <Stage index={2}>{data ? <Output status={data} /> : <StageSkeleton />}</Stage>
        </CrossCell>
      </CrossGrid>
    </section>
  );
}

function Stage({
  index,
  arrow,
  children,
}: {
  index: number;
  arrow?: boolean;
  children: ReactNode;
}) {
  const stage = PIPELINE_STAGES[index]!;
  return (
    <div className="@container relative flex h-full flex-col">
      <span className="text-label text-orange">
        {String(index + 1).padStart(2, '0')} · {stage.label}
      </span>
      <span className="mt-2 text-body-sm text-gray-500">{stage.about}</span>
      <div className="mt-6 flex flex-1 flex-col">{children}</div>
      {arrow ? (
        <span
          aria-hidden
          className="absolute top-1/2 -right-[calc(var(--gutter)/2)] z-[4] flex size-8 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill bg-ink text-orange max-md:hidden"
        >
          <ArrowRight className="size-4" />
        </span>
      ) : null}
    </div>
  );
}

function BigNumber({ value, caption }: { value: number; caption: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-number text-number-1 leading-none text-white tabular-nums">
        {formatNumber(value)}
      </span>
      <span className="text-body-sm text-gray-400">{caption}</span>
    </div>
  );
}

function Collect({ status }: { status: PipelineStatus }) {
  const sources = status.sources.length;
  return (
    <>
      <BigNumber
        value={status.collected}
        caption={`${plural(status.collected, ['материал', 'материала', 'материалов'])} за сутки из ${sources} ${plural(sources, ['источника', 'источников', 'источников'])}`}
      />
      <ul className="mt-6 grid gap-x-6 gap-y-2 @xs:grid-cols-2">
        {status.sources.map((source) => (
          <li
            key={source.id}
            className="flex items-center gap-2 text-caption text-gray-400"
            title={SOURCE_STATUS_LABELS[source.status]}
          >
            <span className={cn('size-1.5 flex-none rounded-pill', STATUS_DOT[source.status])} />
            <span className="truncate">{source.name}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Process({ status }: { status: PipelineStatus }) {
  return (
    <>
      <BigNumber
        value={status.relevant}
        caption={`${plural(status.relevant, ['касается', 'касаются', 'касаются'])} компании, оценено ${status.assessed}`}
      />
      <div className="mt-6 flex flex-wrap gap-2">
        <Tag variant="muted">Правила</Tag>
        <Tag variant="muted">Классификатор</Tag>
        <Tag variant="muted">LLM</Tag>
      </div>
      <div className="mt-auto pt-6">
        {status.llmAvailable ? (
          <Badge status="norma">LLM на связи</Badge>
        ) : (
          <Badge status="avariya">LLM недоступна, работают правила</Badge>
        )}
      </div>
    </>
  );
}

function Output({ status }: { status: PipelineStatus }) {
  return (
    <>
      <BigNumber
        value={status.recommendations}
        caption={plural(status.recommendations, ['совет', 'совета', 'советов'])}
      />
      <ul className="mt-6 flex flex-col gap-2 text-body-sm text-gray-400">
        <li>Индекс и вклад каждого события</li>
        <li>Оценки событий с объяснением</li>
        <li>Дайджест для руководства</li>
      </ul>
    </>
  );
}

function StageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-16 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
