import { useState } from 'react';

import {
  ChatConversation,
  ChatWidget,
  type InboxTranslate,
} from '@kit/inbox/chat';
import { ConversationComposer, createDrafts } from '@kit/inbox/composer';
import type { Message } from '@kit/inbox/model';
import { Button } from '@kit/ui/button';

const french: Record<string, string> = {
  'Chat with us': 'Écrire à l’équipe',
  'Customer support': 'Assistance clientèle',
  'Close chat': 'Fermer la discussion',
  Messages: 'Messages de la conversation',
  'Jump to latest': 'Aller au dernier message',
  Latest: 'Derniers messages',
  'Send reply': 'Envoyer',
  'Write a reply…': 'Écrivez votre réponse…',
  Agent: 'Conseillère',
  Emoji: 'Émoji',
  Enter: 'Entrée',
  'Saving…': 'Envoi en cours…',
  You: 'Vous',
  'New messages': 'Nouveaux messages',
  '{count} new messages': '{count} nouveaux messages',
};

const translate: InboxTranslate = (label, count) => {
  if (label === '{count} unread')
    return count === 1 ? '1 non lu' : String(count) + ' non lus';

  return (french[label] ?? label).replace('{count}', String(count));
};

function Desk({ locale }: { locale: 'fr' | 'en' }) {
  const fr = locale === 'fr';
  const [open, show] = useState(false);
  const [drafts] = useState(createDrafts);
  const [answer, respond] = useState<string>();

  const [messages, update] = useState<Message[]>(() => {
    const welcome = fr
      ? [
          'Bonjour, je suis Léa.',
          'Vous souhaitez déplacer votre rendez-vous ? Je peux vous proposer un autre créneau cette semaine.',
        ]
      : ['Hi Sam, your new invoice is ready. Need a copy?'];

    const messages = welcome.map((text, i): Message => ({
      id: String(i),
      at: '2026-04-21T11:0' + i + ':00Z',
      author: { id: 'support', role: 'agent', name: fr ? 'Léa' : 'Maya' },
      visibility: 'shared',
      parts: [{ type: 'text', text }],
    }));

    if (!fr) {
      const first = messages[0]!;

      first.parts = [
        ...first.parts,
        {
          type: 'choices',
          options: [
            { id: 'copy', label: 'Send a copy' },
            { id: 'skip', label: 'No thanks' },
          ],
        },
      ];
    }

    return messages;
  });

  return (
    <section
      lang={locale}
      className="grid min-w-0 gap-4 rounded-2xl border p-5"
    >
      <div>
        <p className="text-muted-foreground text-xs">
          {fr ? 'Français' : 'English'}
        </p>
        <h2 className="mt-1 text-lg font-semibold">
          {fr ? 'Rendez-vous' : 'Billing'}
        </h2>
      </div>
      <ChatWidget
        lang={locale}
        title={fr ? 'Service des réservations' : 'Billing support'}
        open={open}
        onOpenChange={show}
        unread={fr ? 2 : 1}
        {...(fr && { translate })}
        className="border-border border"
        trigger={
          fr ? (
            <Button
              variant="outline"
              className="h-auto min-h-11 whitespace-normal"
            />
          ) : (
            (props) => (
              <button
                {...props}
                className="bg-primary text-primary-foreground focus-visible:ring-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 font-medium focus-visible:ring-2 [&_svg]:size-4"
              />
            )
          )
        }
      >
        <ChatConversation
          messages={messages}
          viewerId="sam"
          locale={locale}
          onChoice={(_message, id) => respond(id)}
          renderPart={(part, _content, { choose }) => {
            if (part.type !== 'choices' || !choose) return;

            if (answer)
              return (
                <p role="status">
                  {answer === 'copy' ? 'Copy requested' : 'No copy needed'}
                </p>
              );

            return (
              <div className="mt-2 flex flex-wrap gap-2">
                {part.options.map((option) => (
                  <Button
                    key={option.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => choose(option.id)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            );
          }}
          composer={
            <ConversationComposer
              scope={{
                tenantId: 'studio',
                actorId: 'sam',
                conversationId: locale,
                accessRevision: 1,
              }}
              drafts={drafts}
              mode="reply"
              recipient="support"
              channel={{ id: 'web', name: 'Web', features: ['text'] }}
              editor={{ keyboard: 'message' }}
              onSubmit={({ value, requestId }) => {
                const at = new Date().toISOString();

                update((rows) => [
                  ...rows,
                  {
                    id: requestId,
                    at,
                    author: {
                      id: 'sam',
                      role: 'customer',
                      name: 'Sam',
                      label: 'You',
                    },
                    visibility: 'shared',
                    parts: [{ type: 'text', text: value.text }],
                  },
                ]);
              }}
            />
          }
        />
      </ChatWidget>
    </section>
  );
}

export function BilingualSupport() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Desk locale="en" />
      <Desk locale="fr" />
    </div>
  );
}
