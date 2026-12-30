import { ChevronRight } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

import { DataTable, type Pagination, type ColumnDef } from '@kit/data-table';
import { Button } from '@kit/ui/button';

import {
  ApprovalReview,
  type ApprovalItem,
  type ApprovalReviewProps,
} from './review';

export interface ApprovalQueueProps<
  T extends object,
  D extends string = string,
> extends Omit<ApprovalReviewProps<T, D>, 'item'> {
  items: ReadonlyArray<ApprovalItem<T, D>>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  toolbar?: ReactNode;
  pagination?: Extract<Pagination, { mode: 'cursor' | 'offset' }>;
}

export function ApprovalQueue<T extends object, D extends string = string>({
  items,
  selectedId,
  onSelect,
  toolbar,
  pagination,
  className,
  ...review
}: ApprovalQueueProps<T, D>) {
  const current = items.find((item) => item.id === selectedId);
  const t = review.translate ?? ((s: string) => s);
  const panel = useRef<HTMLDivElement>(null);

  const columns: Array<ColumnDef<ApprovalItem<T, D>>> = [
    { accessorKey: 'title', header: t('Request') },
  ];

  return (
    <div
      data-slot="approval-queue"
      className={'@container min-w-0 space-y-4 ' + (className ?? '')}
    >
      {toolbar}

      <div className="grid min-w-0 items-start gap-4 @min-[720px]:grid-cols-[minmax(16rem,2fr)_minmax(0,3fr)]">
        <DataTable
          data={[...items]}
          columns={columns}
          getRowId={(item) => 'approval-' + item.id}
          controls={false}
          caption={t('Approval requests')}
          layout="stacked"
          pagination={pagination ?? false}
          empty={t('No requests')}
          translate={t}
          rowProps={(item) => ({
            className:
              item.id === selectedId
                ? 'bg-muted/60! shadow-[inset_3px_0_0_var(--primary)]'
                : '',
          })}
          renderStackedRow={(item) => (
            <Button
              type="button"
              variant="ghost"
              aria-label={t('Review') + ' ' + item.title}
              aria-current={item.id === selectedId ? 'true' : undefined}
              className="h-auto w-full justify-start p-0 text-start font-normal whitespace-normal hover:bg-transparent"
              onClick={() => {
                onSelect(item.id);
                panel.current?.focus();
              }}
            >
              <span className="grid min-w-0 flex-1 gap-1.5 [overflow-wrap:anywhere]">
                <span className="text-muted-foreground flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span>{item.subjectId}</span>
                  <span>{item.submitted}</span>
                </span>

                <span className="font-semibold">{item.title}</span>

                <span className="text-muted-foreground flex flex-wrap justify-between gap-1 text-xs">
                  <span>{item.requester}</span>
                  <span className="text-foreground font-medium">
                    {item.decisionLabel ??
                      item.decision ??
                      item.summary ??
                      t('Pending')}
                  </span>
                </span>
              </span>

              <ChevronRight className="text-muted-foreground" />
            </Button>
          )}
        />

        <div
          ref={panel}
          tabIndex={-1}
          className="min-w-0 scroll-mt-16 rounded-xl outline-none focus-visible:ring-2"
          aria-live="polite"
        >
          {current ? (
            <ApprovalReview item={current} {...review} />
          ) : (
            <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
              {t('Select a request to review')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
