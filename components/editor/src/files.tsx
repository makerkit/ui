"use client";
import { useEffect, useImperativeHandle, useRef, useState, Fragment, type Ref } from "react";
import { Paperclip, FileText, X, RotateCw } from "lucide-react";
import { InputGroupButton } from "@kit/ui/input-group";
import { Progress } from "@kit/ui/progress";
import { Item, ItemTitle, ItemContent, ItemDescription, ItemActions } from "@kit/ui/item";
import { attachmentsOf, type AttachmentReference } from "./model";
import type { AttachmentOptions, FileDraft, Translate } from "./types";
export interface FileHandle {
  add: (files: File[]) => void;
  prepare: () => Promise<AttachmentReference[]>;
  confirm: () => void;
}
function Preview({ file }: { file: File | undefined }) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return;
    const src = URL.createObjectURL(file);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url ? (
    <img className="size-9 rounded object-cover" src={url} alt="" />
  ) : (
    <FileText className="size-5" />
  );
}
export function AttachmentTray({
  files,
  remove,
  retry,
  renderItem,
  frozen,
  t = (s) => s,
}: {
  files: readonly FileDraft[];
  remove?: (key: string) => void;
  retry?: (key: string) => void;
  frozen?: boolean;
  t?: Translate;
  renderItem?: AttachmentOptions["renderItem"];
}) {
  return files.length ? (
    <div className="flex w-full min-w-0 flex-wrap gap-2 py-1">
      {files.map((d) => {
        const file = d.reference ?? d.file;
        const actions = (
          <ItemActions>
            {retry && d.error && (
              <InputGroupButton
                size="icon-xs"
                aria-label={t("Retry upload")}
                disabled={frozen}
                onClick={() => retry(d.key)}
              >
                <RotateCw />
              </InputGroupButton>
            )}
            {remove && (
              <InputGroupButton
                size="icon-xs"
                aria-label={t("Remove attachment")}
                disabled={frozen}
                onClick={() => remove(d.key)}
              >
                <X />
              </InputGroupButton>
            )}
          </ItemActions>
        );
        return (
          <Fragment key={d.key}>
            {renderItem ? (
              renderItem(d, actions)
            ) : (
              <Item variant="outline" className="w-60 max-w-full gap-2 p-2">
                <Preview file={d.file} />
                <ItemContent className="min-w-0">
                  <ItemTitle className="block max-w-full truncate">{file?.name}</ItemTitle>
                  {d.error ? (
                    <span role="alert" className="text-xs text-destructive">
                      {t(d.error)}
                    </span>
                  ) : d.progress !== undefined ? (
                    <Progress aria-label={t("Uploading")} value={d.progress} />
                  ) : (
                    <ItemDescription>{Math.ceil((file?.size ?? 0) / 1024)} KB</ItemDescription>
                  )}
                </ItemContent>
                {actions}
              </Item>
            )}
          </Fragment>
        );
      })}
    </div>
  ) : null;
}
export default function Files({
  ref,
  options: o,
  frozen,
  attached,
  t,
}: {
  ref: Ref<FileHandle>;
  options: AttachmentOptions;
  frozen: boolean;
  attached: (v: boolean) => void;
  t: Translate;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [local, set] = useState<FileDraft[]>([]);
  const [error, fail] = useState("");
  const files = o.value ?? local;
  const current = useRef(files);
  const jobs = useRef(new Map<string, { controller: AbortController; promise: Promise<void> }>());
  const captured = useRef<string[]>([]);
  const live = useRef(o);
  live.current = o;
  useEffect(() => {
    current.current = files;
    attached(!!files.length);
    for (const [key, job] of jobs.current)
      if (!files.some((f) => f.key === key)) job.controller.abort();
  }, [files, attached]);
  useEffect(
    () => () => {
      for (const job of jobs.current.values()) job.controller.abort();
      attached(false);
    },
    [attached],
  );
  function change(next: FileDraft[]) {
    current.current = next;
    set(next);
    live.current.onChange?.(next);
  }
  function update(next: FileDraft) {
    change(current.current.map((f) => (f.key === next.key ? next : f)));
  }
  function upload(key: string) {
    const active = jobs.current.get(key);
    if (active) return active.promise;
    const item = current.current.find((f) => f.key === key);
    if (!item?.file || item.reference) return Promise.resolve();
    const file = item.file;
    const controller = new AbortController(),
      signal = controller.signal;
    const progress = (percent: number) => {
      if (!signal.aborted && jobs.current.get(key)?.controller === controller)
        update({ file, key, progress: Math.max(0, Math.min(100, percent)) });
    };
    const promise = Promise.resolve().then(async () => {
      progress(0);
      try {
        const id = await o.upload(file, { signal, progress });
        const reference = attachmentsOf([
          { id, name: file.name, size: file.size, mime: file.type },
        ])[0]!;
        if (signal.aborted) {
          o.abandon?.(reference);
          return;
        }
        update({ file, key, reference });
      } catch {
        if (!signal.aborted) update({ file, key, error: "Upload failed" });
      } finally {
        jobs.current.delete(key);
      }
    });
    jobs.current.set(key, { controller, promise });
    return promise;
  }
  function add(incoming: File[]) {
    if (frozen) return;
    fail("");
    for (const file of incoming) {
      if (current.current.length >= (o.maxFiles ?? 5)) {
        fail("Too many files");
        break;
      }
      if (
        file.size > (o.maxBytes ?? 10_000_000) ||
        (o.accept?.length &&
          !o.accept.some((type) =>
            type.startsWith(".")
              ? file.name.toLowerCase().endsWith(type.toLowerCase())
              : type.endsWith("/*")
                ? file.type.startsWith(type.slice(0, -1))
                : type === file.type,
          ))
      ) {
        fail("File type or size not allowed");
        continue;
      }
      const key = crypto.randomUUID();
      change([...current.current, { file, key }]);
      if (!o.deferred) void upload(key);
    }
  }
  useImperativeHandle(ref, () => ({
    add,
    async prepare() {
      captured.current = current.current.map((f) => f.key);
      await Promise.all(captured.current.map(upload));
      return attachmentsOf(
        captured.current.map((key) => current.current.find((f) => f.key === key)?.reference),
      );
    },
    confirm() {
      change(current.current.filter((f) => !captured.current.includes(f.key)));
    },
  }));
  return (
    <>
      <input
        hidden
        type="file"
        multiple
        ref={input}
        aria-label={t("Choose attachments")}
        accept={o.accept?.join(",")}
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <InputGroupButton
        size="icon-sm"
        aria-label={t("Attach files")}
        disabled={frozen}
        onClick={() => input.current?.click()}
      >
        <Paperclip />
      </InputGroupButton>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {t(error)}
        </span>
      )}
      <div className={files.length ? "order-first w-full min-w-0" : "hidden"}>
        <AttachmentTray
          files={files}
          frozen={frozen}
          renderItem={o.renderItem}
          t={t}
          retry={(key) => void upload(key)}
          remove={(key) => {
            jobs.current.get(key)?.controller.abort();
            const reference = current.current.find((f) => f.key === key)?.reference;
            change(current.current.filter((f) => f.key !== key));
            fail("");
            if (reference) o.abandon?.(reference);
          }}
        />
      </div>
    </>
  );
}
