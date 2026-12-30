'use client';
import { useState } from 'react';

import {
  DocumentBuilder,
  type BlockDefinition,
  type CustomBlock,
  type DocumentDraft,
} from '@kit/document-builder';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

type Reference = CustomBlock & { type: 'reference'; code: string };

const reference: BlockDefinition<Reference> = {
  type: 'reference',
  label: 'Referencia',
  create: (id) => ({ kind: 'custom', type: 'reference', id, code: '' }),
  edit: (block, change) => (
    <Input
      aria-label="Código"
      value={block.code}
      onChange={(event) => change({ ...block, code: event.target.value })}
    />
  ),
  render: (block) => <strong>Expediente {block.code}</strong>,
};

const draft: DocumentDraft<Reference> = {
  title: 'Aviso para {{cliente}}',
  blocks: [
    { id: 'ref', type: 'reference', kind: 'custom', code: 'AC-1024' },
    {
      id: 'notice',
      kind: 'paragraph',
      text: 'Tu solicitud ha sido aprobada. Conserva el número de expediente.',
    },
  ],
};

const messages: Record<string, string> = {
  'Document builder': 'Editor de documentos',
  'Document preview': 'Vista del documento',
  'Document title': 'Título',
  'Untitled document': 'Sin título',
  'Merge fields': 'Variables',
  Heading: 'Título',
  Paragraph: 'Párrafo',
  Quote: 'Cita',
  Divider: 'Separador',
  'Move {block} up': 'Subir {block}',
  'Move {block} down': 'Bajar {block}',
  'Remove {block}': 'Eliminar {block}',
  'Duplicate {block}': 'Duplicar {block}',
  'Write a {block}…': 'Escribe un {block}…',
  Preview: 'Vista previa',
  'Back to editor': 'Volver al editor',
  'Unavailable block': 'Bloque no disponible',
};
export default function Notice() {
  const [value, set] = useState(draft);
  const [enabled, enable] = useState(false);

  return (
    <div lang="es" className="mx-auto max-w-3xl space-y-4 p-5">
      <p>
        El bloque de referencia está desactivado. Actívalo para recuperar el
        número de expediente.
      </p>
      <Button type="button" variant="outline" onClick={() => enable(!enabled)}>
        {enabled ? 'Desactivar referencia' : 'Activar referencia'}
      </Button>
      <DocumentBuilder<Reference>
        value={value}
        onChange={set}
        values={{ cliente: 'María' }}
        registry={enabled ? [reference] : []}
        translate={(message, count) =>
          count === undefined
            ? (messages[message] ?? message)
            : count + ' ' + (count === 1 ? 'bloque' : 'bloques')
        }
        renderInspector={({ block, editable, change }) =>
          block.kind === 'paragraph' &&
          editable && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                change?.({
                  ...block,
                  text: block.text + '\nAtentamente, el equipo de atención.',
                })
              }
            >
              Añadir despedida
            </Button>
          )
        }
      />
    </div>
  );
}
