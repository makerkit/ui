# Stream a checklist over HTTP

Turn pasted notes into a downloadable Markdown checklist. A Node server removes duplicate tasks, streams the result one line at a time and waits for a decision before saving. The transformation runs locally and requires no model, credentials or external services.

## Run the example

Start in the repository root with the workspace dependencies installed and the Next Supabase development host prepared. The example uses the workspace's React, Vite+, host controls and public Agentic exports. Use a Node version supported by this repository.

```sh
node examples/agentic-stream/server.ts
```

Open [the local workspace](http://127.0.0.1:4217/) in a browser. Stop the server with Ctrl+C.

1. Choose **Prepare checklist** with the sample notes or enter up to 30 distinct lines.
2. Choose **Disconnect** while the event count advances. Wait a few seconds, then choose **Reconnect**. The server keeps processing and the transcript catches up from its last event.
3. Select **Drop the reply after the decision** and choose **Save checklist**. The server commits the decision, starts the HTTP response and closes the socket mid-response.
4. Choose **Check receipt**. The client looks up the outcome using the original request ID. Download the saved Markdown or reload the page to restore the run.
5. Choose **Start over** and try **Discard**. The server records the decision without saving a downloadable checklist.

## Trace the integration

- [api.ts](./api.ts) owns the ordered event log, subscriber lifecycle, proposed text and receipt. Each run belongs to an HTTP-only cookie. Decision writes verify ownership, request ID and base revision. A repeated matching decision returns the original receipt. Conflicting decisions return HTTP 409.
- [transport.ts](./transport.ts) decodes newline-delimited JSON from `GET /api/runs/{id}/events?after={cursor}`. It validates frames with `isAgentEvent`, consumes them with `consumeAgentStream` and advances the cursor through `reduceSession` from `@kit/agentic/model`. Aborting the subscription leaves the server job running. A page reload rebuilds the session from event one.
- [main.tsx](./main.tsx) renders `AgentTranscript` and `Approval` from `@kit/agentic`. The app owns reconnection and the decision states. After an uncertain write it queries the receipt before offering another decision.

This development server binds to loopback. It retains up to 128 runs, including source notes and discarded proposals, in memory. Runs expire after 15 minutes and restarting clears all records. Use sample data. For deployment, authenticate the user, authorize each read and write, and persist the version check, mutation, receipt and sequenced events in the same transaction. Apply an explicit retention policy.

## Verify

The Node tests start a temporary loopback server. The browser test uses the existing Playwright Chromium installation and checks reconnect, receipt recovery, a mobile reload, the downloaded file and denial.

```sh
node_modules/.bin/tsc -p examples/agentic-stream
node --test examples/agentic-stream/stream.test.ts
```
