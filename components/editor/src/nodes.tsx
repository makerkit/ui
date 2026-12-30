'use client';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  DecoratorNode,
  TextNode,
  type NodeKey,
  type EditorConfig,
} from 'lexical';
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  validAsset,
  validMention,
  type Asset,
  type EntityReference,
} from './model';
import { resolveAsset, mentionClass, type Presentation } from './tree';

export class MentionNode extends TextNode {
  __ref: EntityReference;
  constructor(
    ref: EntityReference = { id: '', entityType: '', trigger: '@', label: '' },
    key?: NodeKey,
  ) {
    super(ref.trigger + ref.label, key);
    this.__ref = ref;
  }
  static getType() {
    return 'mention';
  }
  static clone(node: MentionNode) {
    return new MentionNode(node.__ref, node.__key);
  }
  static importJSON(data: unknown) {
    if (!validMention(data)) {
      throw Error('Invalid mention');
    }

    const { id, trigger, label, entityType } = data;
    return new MentionNode({ id, trigger, label, entityType }).setMode('token');
  }
  exportJSON() {
    return {
      ...super.exportJSON(),
      ...this.__ref,
      type: 'mention',
      version: 1,
    };
  }
  createDOM(config: EditorConfig) {
    const span = super.createDOM(config);
    span.classList.add(...mentionClass.split(' '));
    return span;
  }
  isTextEntity() {
    return true;
  }
  canInsertTextBefore() {
    return false;
  }
  canInsertTextAfter() {
    return false;
  }
}
export function $createMention(ref: EntityReference) {
  if (!validMention(ref)) {
    throw Error('Invalid mention');
  }

  const { id, label, trigger, entityType } = ref;
  return new MentionNode({ id, label, trigger, entityType }).setMode('token');
}
export const ImageContext =
  createContext<Presentation['resolveImage']>(undefined);
export class ImageNode extends DecoratorNode<React.ReactNode> {
  __asset: Asset;
  constructor(asset: Asset = { id: '', alt: '' }, key?: NodeKey) {
    super(key);
    this.__asset = asset;
  }
  static getType() {
    return 'image';
  }
  static clone(node: ImageNode) {
    return new ImageNode(node.__asset, node.__key);
  }
  static importJSON(data: unknown) {
    if (!validAsset(data)) {
      throw Error('Invalid asset');
    }

    return new ImageNode({
      id: data.id,
      alt: data.alt,
      ...(data.caption ? { caption: data.caption } : {}),
    });
  }
  exportJSON() {
    return {
      ...super.exportJSON(),
      ...this.__asset,
      type: 'image',
      version: 1,
    };
  }
  createDOM() {
    return document.createElement('span');
  }
  updateDOM() {
    return false;
  }
  getTextContent() {
    return this.__asset.alt;
  }
  isInline() {
    return true;
  }
  decorate() {
    return <InlineImage node={this} />;
  }
}
function InlineImage({ node }: { node: ImageNode }) {
  const [editor] = useLexicalComposerContext();

  const editable = useSyncExternalStore(
    (cb) => editor.registerEditableListener(cb),
    () => editor.isEditable(),
    () => false,
  );

  const asset = node.__asset;
  const url = resolveAsset(asset, useContext(ImageContext));
  const [failed, fail] = useState<string>();

  return (
    <span className="group relative inline-flex max-w-full flex-col align-middle">
      {url && failed !== url ? (
        <img
          src={url}
          alt={asset.alt}
          draggable={false}
          onError={() => fail(url)}
        />
      ) : (
        <span className="bg-muted rounded p-2">
          {asset.alt || 'Image unavailable'}
        </span>
      )}
      {asset.caption && (
        <span className="text-muted-foreground text-center text-xs">
          {asset.caption}
        </span>
      )}
      {editable && (
        <button
          type="button"
          aria-label="Remove image"
          className="bg-background absolute top-1 right-1 size-7 rounded shadow-sm"
          onClick={() =>
            editor.update(() => {
              if (editor.isEditable() && node.isAttached()) {
                node.remove();
              }
            })
          }
        >
          ×
        </button>
      )}
    </span>
  );
}
