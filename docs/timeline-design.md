# Timeline design

| Starting point | Retain in Timeline | Keep in the application |
| --- | --- | --- |
| Internal Tools RecordTimeline, useRecordWork and generated record page | Ordered rows, plain comments, localized timestamps, optional controls and page destinations | Record scope, localized field and status dictionaries, approved identity maps and router |
| RecordFiles, RecordOwner, RecordStatus, RecordApprovals, RecordReview and RelatedSection | Compact event summaries, explicit import origin, authorized detail slots | Independent file routes, review dialogs, workflow rules, locks and writes |
| record_activity, record-history, record-readers and record-work services | Stable identities, former member fallback, generic redacted changes and links, sender verification | Same-transaction history, access checks, notifications, purge and separate admin audit log |
| Editor discussion | Comment layout, grouped replies, optional editing actions and temporary rows | Target and audience, permissions, batch resolution, persistence and conflicts |
| Editable Properties | ActivityChanges disclosure | Pass only authorized historical snapshots to PropertyChanges. Internal Tools stores field names alone. |

Use the private timeline item at packages/timeline. The client entry provides ActivityTimeline, ActivityGroup, ActivityItem, ActivityFeed, ActivityFilters, ActivityChanges, Comment and CommentThread. Data callers use built-in events or typed ID, timestamp and render functions. Children support hand-built groups. The pure model entry groups adjacent dates in an explicit zone and reconciles pages and pending rows without React. Keep input order by default. Reverse a known ordering explicitly for a different reading direction. Never sort a partial server page.

Internal Tools reads 20 events per page by descending time then ID. Keep its previous and next destinations. Cursor callers own their requests and ignore results after a record, access or query generation changes. Preserve stable rows on overlap, revise in place and keep deletion tombstones until a fresh snapshot. Use an anchor for prepends and let readers decide when to reveal buffered events.

Composer owns the draft, uploads, mentions, request ID, submit lock, failure and unknown states. Match a pending row only by request ID or canonical ID. Keep the editor locked on unknown until a scoped lookup confirms delivery. A server without idempotency must reconcile manually. Scope drafts by tenant, user, record, access revision, target and audience. Use RichText and AttachmentTray for authorized historical content. The application handles immutable audience and edit versions.

Six pinned hosts expose Marker, Message, Bubble, MessageScroller and Attachment. TanStack Supabase lacks all five. Use public Item, Avatar, Collapsible, Separator, Tabs, Button, DropdownMenu, AlertDialog and Skeleton everywhere. Select enhanced preview composition at mount time. A record history scrolls like a document, so avoid chat auto-follow. No optional package, Lexical import, provider or transport belongs in the shipped source. Measure read-only, plain, rich and interactive graphs separately.
