# File Manager

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Use File Manager for an authorized directory of project files or client deliverables. Customers can navigate folders, filter and sort the current folder, switch views, inspect earlier versions and manage files. The app supplies storage, access policy and writes.

Try the full-page [production studio example](https://ui.makerkit.dev/screens/studio). Edit the campaign brief and open the updated preview in Files.

Try the [client portal file gallery](https://ui.makerkit.dev/screens/client-portal#shared-files). Open a shared design to preview or download the same SVG.

Use `renderEmpty={({ query, clear }) => …}` to customize an empty folder or a search with no matches. Calling `clear()` resets the search and focuses the input while keeping the current folder open.

## Installation

Run `npx @makerkit/cli plugins add file-manager` if the package is missing. The package uses React 19, Lucide and the host Button, Dialog and Input.

## Browse client deliverables

Pass the complete visible tree for a single workspace, including one root directory with a null parent. IDs must be unique. Every other item needs a visible folder as its parent. Use ISO dates for `modified` and update `revision` whenever an entry changes. For large remote collections, load a bounded subtree as its own root or use a server-paged Data Table.

```tsx
'use client';
import { FileManager, type FileEntry } from '@kit/file-manager';
const entries: FileEntry[] = [
  {
    kind: 'folder',
    id: 'root',
    name: 'Workspace',
    parentId: null,
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'folder',
    id: 'launch',
    name: 'Launch',
    parentId: 'root',
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'file',
    id: 'brief',
    name: 'Brief.md',
    bytes: 512,
    parentId: 'launch',
    revision: '1',
    modified: '2026-12-10',
  },
  {
    kind: 'file',
    id: 'notes',
    name: 'Notes.md',
    bytes: 288,
    parentId: 'root',
    revision: '2',
    modified: '2026-12-09',
  },
];
export default function Documents() {
  return (
    <FileManager
      scopeKey="studio:alex:1"
      entries={entries}
      renderPreview={(file) => (
        <p>
          {file.id === 'brief'
            ? 'Launch the winter collection on Friday.'
            : 'Review the final draft with the client.'}
        </p>
      )}
    />
  );
}
```

Include tenant, viewer, root and access revision in `scopeKey`. Changing it clears drafts, search, navigation and pending UI, and signals active transfers to abort. Reconcile outstanding requests in the originating workspace. Keep immutable entry arrays so changes reach the index.

The [client portal](https://ui.makerkit.dev/examples/file-manager-client-portal) starts in grid view and supplies a read-only preview. Omit `onWrite` and `onUpload` for read-only access. `renderPreview(file, version)` receives the current file and an optional historical version. Return undefined to use the built-in metadata display. Provide only authorized versions. Resolve private downloads or safe, isolated previews through your app after checking that the requested version belongs to the file. Avoid exposing storage keys and rendering untrusted HTML.

## Manage project files

Try [Upload and rename](https://ui.makerkit.dev/examples/file-manager-upload-and-rename) for an intake folder. Give the directory `writable: true, accepts: ['upload']`, grant `permissions: ['rename']` on files, and provide both callbacks. `accepts` narrows the allowed incoming operations to any subset of `'upload'`, `'folder'` and `'move'`. Omitting it preserves all three on writable folders. An empty list permits none. File picking and dropping follow the same rule. Use `accepts(directory, operation)` from `@kit/file-manager/model` for your controls. Pass `translate` to localize navigation, actions, transfer feedback and accessible labels.

The [project files example](https://ui.makerkit.dev/examples/file-manager-project-files) includes optimistic concurrency checks, a preview with two versions and a simulated interruption. Choose **Interrupt next save**, then create a folder and retry. The example stores file metadata in memory and simulates transfer progress. It never sends file bytes.

Grant `rename`, `move` or `trash` through each entry's `permissions`. Set `canShare` on files that can change project member access, and `shared` for the current state. The sharing control requests project member access only. Trash accepts files and empty folders.

Pass `onWrite(request)` to handle the discriminated `FileWrite` union. Create uses `kind: 'folder'` and a destination. Rename, move, trash and share pass a source. Move also captures the destination. References carry the ID and reviewed revision. Check decoded payloads and identity on the server. In a transaction, reauthorize the actor and affected records, lock and recheck source and destination revisions, ancestry, name conflicts, sharing permissions and trash eligibility. The local `fileProblem(fileIndex(entries), action)` helper in `@kit/file-manager/model` is for typed actions against a complete tree.

## Transfer and recover

Picking or dropping files uses the same `onUpload(batch, { signal, progress })` callback. The batch keeps its original destination and ordered files across navigation. Report progress between 0 and 100. Enforce file type, name, quota and size policies on the server.

For Stack Files, call `describeFile` and `transferFile` from `@makerkit/files/browser`. Use a stable per-file request key derived from the batch request ID and file position. Keep resumable sessions in your adapter. After verification, claim each authorized file and insert its attachment in the same transaction. Recheck destination access before claiming. Folder membership, versions and sharing are application records.

Both callbacks return a `FileResult`. Store request identity and payload under the authorized scope and deduplicate retries. Include file identity for uploads. Refetch and reconcile uncertain or partially completed operations before creating another request.

- Return `{ status: 'saved' }` after publishing the accepted entries to the parent.
- Return `{ status: 'rejected', message }` only for a known refusal. Use a message safe for the viewer.
- Return `{ status: 'unknown' }` or throw on uncertain completion. Retry reuses the same request ID and payload. Choose **Review later** to keep browsing, then **Resume request** to review the same operation. The manager blocks other writes until it resolves. Keep the adapter available and reconcile pending operations in the app if recovery must survive a reload.

Use `className` for the outer layout and the `file-manager`, `file-entry`, `file-preview` and `file-transfer` data slots for scoped styling.
