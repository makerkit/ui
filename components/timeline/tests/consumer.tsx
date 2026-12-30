import { Composer, type ComposerProps, type EditorDocument } from '@kit/editor';
import { RichText } from '@kit/editor/render';
import { PropertyChanges, defineProperties } from '@kit/properties';
import {
  ActivityFeed,
  ActivityGroup,
  ActivityItem,
  ActivityTimeline,
  ActivityChanges,
  Comment,
  CommentThread,
} from '@kit/timeline';

type Deal = { key: string; at: number; author: { display: string } } & (
  | { type: 'meeting'; minutes: number }
  | { type: 'stage'; stage: string }
);
export function History({
  rows,
  doc,
  send,
}: {
  rows: Deal[];
  doc: EditorDocument;
  send: ComposerProps['onSubmit'];
}) {
  return (
    <>
      <ActivityTimeline
        items={rows}
        getId={(r) => r.key}
        getTimestamp={(r) => r.at}
        renderItem={(r) => {
          // @ts-expect-error narrowing is required
          void r.minutes;

          return (
            <ActivityItem
              actor={{ kind: 'person', name: r.author.display }}
              timestamp={r.at}
            >
              {r.type === 'meeting' ? r.minutes : r.stage}
            </ActivityItem>
          );
        }}
      />
      <ActivityFeed
        items={[{ invoice: 1 }]}
        getId={(r) => String(r.invoice)}
        getTimestamp={() => 0}
        renderItem={(r) => r.invoice.toFixed(2)}
      />
      <ActivityGroup label="Today">
        <Comment createdAt={0}>Plain</Comment>
      </ActivityGroup>
      <CommentThread
        replies={[doc]}
        getId={() => 'a'}
        renderReply={(value) => <RichText value={value} />}
        composer={<Composer scopeKey="invoice" onSubmit={send} />}
      />
      <ActivityChanges summary="Review">
        <PropertyChanges
          fields={defineProperties<{ code: string }>()({
            code: { type: 'text', label: 'Code' },
          })}
          before={{ code: 'a' }}
          after={{ code: 'b' }}
        />
      </ActivityChanges>
    </>
  );
}
