---
'@kit/calendar': minor
'@kit/filters': patch
'@kit/properties': patch
---

Add editable record calendars, scheduling controls, resource lanes and booking workflows with a server-safe model and separate client entry points.

Show remaining seats in daily and weekly slot pickers. The Stack Booking examples check host calendar conflicts before offering and reserving times, and load only the selected staff lanes.

Compare proposed hours and booking rules with saved availability before saving. Check schedule and booking type versions together so a stale edit rolls back the entire save.

Recover a lost booking, hold, cancellation or recurring series response with a read-only check. Check that the original request matches before showing a recovered booking. Close stale confirmations when a newer version arrives and keep recovery available if an action disappears.

Add an opt-in personal calendar overlay to booking, rescheduling and standalone scheduling controls. Compare guest events with openings through a provider-neutral loader, keeping private data out of booking requests.

Compare weekly openings, keep an unresolved reservation locked through recovery, and align the date picker trigger with its input. Preserve temporary hours, exception drafts and the original hold deadline across changes of view.

Use a responsive selected-day agenda, keyboard slot navigation and reversible opening hours. Keep booking details through conflicts and present a focused receipt. Give the saved-view manager an accessible current-view description and align active filter chips with the Edit filters and Clear filters buttons.
