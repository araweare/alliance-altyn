import { AssessmentMethods } from '@/widgets/assessment-methods';
import { PipelineStrip } from '@/widgets/pipeline-strip';
import { SourcesTable } from '@/widgets/sources-table';

export function SourcesView() {
  return (
    <div className="flex flex-col gap-24">
      <PipelineStrip />
      <SourcesTable />
      <AssessmentMethods />
    </div>
  );
}
