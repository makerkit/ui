---
'@kit/file-manager': patch
'@kit/global-search': patch
'@kit/inbox': patch
---

App demos now use the starter kit’s empty states. Empty views fill the workspace below the toolbar on desktop and mobile. Clear filters, return to a full list, or start a new record directly from an empty view.

File Manager and Global Search now accept an optional `renderEmpty` callback with the current query and a clear action. Inbox accepts an optional `empty` reader prompt.
