'use client';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { FormCover } from './appearance';
import {
  lightText,
  veil,
  visibleMedia,
  type ConversationDesign,
  type ConversationScreen,
  type FieldOptions,
  type Theme,
} from './model';
import { hex } from './surface';

const narrow = {
  top: 'relative inset-auto m-0 block min-h-[min(11rem,28dvh)] rounded-none',
  inline:
    'relative inset-auto mx-5 mt-5 block min-h-[min(11rem,28dvh)] rounded-xl @md:mx-9 @md:mt-9',
  background: 'absolute inset-0 block',
  none: 'hidden',
};

const wide = {
  left: '@2xl:relative @2xl:inset-auto @2xl:m-0 @2xl:block @2xl:min-h-[min(26rem,60dvh)] @2xl:rounded-none',
  right:
    '@2xl:relative @2xl:inset-auto @2xl:order-last @2xl:m-0 @2xl:block @2xl:min-h-[min(26rem,60dvh)] @2xl:rounded-none',
  top: '@2xl:relative @2xl:inset-auto @2xl:m-0 @2xl:block @2xl:min-h-52 @2xl:rounded-none',
  inline:
    '@2xl:relative @2xl:inset-auto @2xl:mx-12 @2xl:mt-12 @2xl:block @2xl:min-h-60 @2xl:rounded-xl',
  background:
    '@2xl:absolute @2xl:inset-0 @2xl:m-0 @2xl:block @2xl:min-h-0 @2xl:rounded-none',
};

const tracks = {
  left: '@2xl:grid-cols-2 @2xl:grid-rows-1',
  right: '@2xl:grid-cols-2 @2xl:grid-rows-1',
  top: '@2xl:grid-rows-[auto_1fr]',
  inline: '@2xl:grid-rows-[auto_1fr]',
  background: '@2xl:grid-rows-1',
};

// Text colors follow the picture behind them, separately at each size.
const tones = {
  narrow: {
    light:
      'text-foreground [--control-scheme:dark] [--background:#18181b] [--held-fill:#18181b] [--border:#ffffff66] [--foreground:#ffffff] [--input:#ffffff99] [--muted-foreground:#ffffffe0] [--muted:#3f3f46]',
    dark: 'text-foreground [--control-scheme:light] [--background:#ffffff] [--held-fill:#ffffff] [--border:#18181b33] [--foreground:#18181b] [--input:#18181b66] [--muted-foreground:#3f3f46] [--muted:#f4f4f5]',
    none: '',
  },
  wide: {
    light:
      '@2xl:text-foreground @2xl:[--control-scheme:dark] @2xl:[--background:#18181b] @2xl:[--held-fill:#18181b] @2xl:[--border:#ffffff66] @2xl:[--foreground:#ffffff] @2xl:[--input:#ffffff99] @2xl:[--muted-foreground:#ffffffe0] @2xl:[--muted:#3f3f46]',
    dark: '@2xl:text-foreground @2xl:[--control-scheme:light] @2xl:[--background:#ffffff] @2xl:[--held-fill:#ffffff] @2xl:[--border:#18181b33] @2xl:[--foreground:#18181b] @2xl:[--input:#18181b66] @2xl:[--muted-foreground:#3f3f46] @2xl:[--muted:#f4f4f5]',
    none: '@2xl:[--control-scheme:inherit] @2xl:[--background:inherit] @2xl:[--held-fill:initial] @2xl:[--border:inherit] @2xl:[--foreground:inherit] @2xl:[--input:inherit] @2xl:[--muted-foreground:inherit] @2xl:[--muted:inherit]',
  },
};

type Tone = 'light' | 'dark' | 'none';

// Text at twice its size leaves about as many letters as a watch would.
const narrowed = [
  '[&_[data-option]]:min-w-0 [&_[data-option]>*]:min-w-0',
  '@max-[18rem]:[&_[data-form-size]]:px-3',
  '@max-[18rem]:[&_[data-option]]:gap-2',
  '@max-[18rem]:[&_[data-option]_kbd]:hidden',
].join(' ');

// A phone on its side has room for the choices, not for the air.
const low = [
  '[@media(max-height:30rem)]:[&_[data-form-size]]:min-h-0',
  '[@media(max-height:30rem)]:[&_[data-form-size]]:gap-3',
  '[@media(max-height:30rem)]:[&_[data-form-size]]:px-6',
  '[@media(max-height:30rem)]:[&_[data-form-size]]:py-4',
  '[@media(max-height:30rem)]:[&_[data-question-label]]:mb-1!',
  '[@media(max-height:30rem)]:[&_[data-question-label]]:text-[1.375rem]',
  '[@media(max-height:30rem)]:[&_[data-option]]:min-h-10',
  '[@media(max-height:30rem)]:[&_[data-option]]:gap-2',
  '[@media(max-height:30rem)]:[&_[data-option]]:px-2.5',
  '[@media(max-height:30rem)]:[&_[data-option]]:py-1.5',
  '[@media(max-height:30rem)]:[&_[data-option]]:text-sm',
].join(' ');

function Media({
  media,
  renderVideo,
}: {
  media: NonNullable<ReturnType<typeof visibleMedia>>;
  renderVideo?: FieldOptions['renderVideo'];
}) {
  const { art, source, alt = '', mobile } = media;

  if (art !== 'image' && art !== 'video') {
    return <FormCover cover={art} />;
  }

  const x = media.focalX ?? 50;
  const y = media.focalY ?? 50;
  const zoom = media.zoom ?? 1;

  const frame = {
    '--x': x + '%',
    '--y': y + '%',
    '--zoom': zoom,
    '--mx': (mobile?.focalX ?? x) + '%',
    '--my': (mobile?.focalY ?? y) + '%',
    '--mzoom': mobile?.zoom ?? zoom,
  } as CSSProperties;

  const fit = media.fit ?? 'cover';

  const className =
    'absolute inset-0 size-full [object-position:var(--mx)_var(--my)] [scale:var(--mzoom)] [transform-origin:var(--mx)_var(--my)] @2xl:[object-position:var(--x)_var(--y)] @2xl:[scale:var(--zoom)] @2xl:[transform-origin:var(--x)_var(--y)] ' +
    ((mobile?.fit ?? fit) === 'contain' ? 'object-contain ' : 'object-cover ') +
    (fit === 'contain' ? '@2xl:object-contain' : '@2xl:object-cover');

  if (art === 'image') {
    return (
      <img
        src={source}
        alt={alt}
        referrerPolicy="no-referrer"
        className={className}
        style={frame}
      />
    );
  }

  const player = renderVideo?.(source, alt);

  if (player) {
    return <div className="absolute inset-0">{player}</div>;
  }

  return (
    <Video source={source} label={alt} className={className} style={frame} />
  );
}

/** Backgrounds play silently, and stay still when motion is reduced. The same
 * video can be a background on phones only, so its place decides. */
function Video({
  source,
  label,
  ...props
}: {
  source: string;
  label: string;
  className: string;
  style: CSSProperties;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [background, place] = useState(false);

  useLayoutEffect(() => {
    const media = ref.current?.closest('[data-conversation-media]');

    if (!media) {
      return;
    }

    const read = () => place(getComputedStyle(media).position === 'absolute');
    read();
    const observer = new ResizeObserver(read);
    observer.observe(media);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = ref.current;

    if (
      !video ||
      !background ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    // React sets `muted` only once, and sound would stop it from starting.
    video.muted = true;
    // Browsers may refuse. The first frame is still a complete background.
    void video.play().catch(() => {});
    return () => video.pause();
  }, [background, source]);

  return (
    <video
      ref={ref}
      {...props}
      src={source}
      aria-label={label || undefined}
      aria-hidden={(background && !label) || undefined}
      preload="metadata"
      playsInline
      muted={background}
      loop={background}
      controls={!background}
    />
  );
}

export function ConversationFrame({
  screen,
  transition,
  identity,
  position = 0,
  children,
  theme,
  renderVideo,
  tools,
  front,
  progress,
}: {
  screen?: ConversationScreen | undefined;
  transition?: ConversationDesign['transition'];
  identity: string;
  /** Its place in the conversation, so going back moves the other way. */
  position?: number;
  children: ReactNode;
  theme?: Theme | undefined;
  renderVideo?: FieldOptions['renderVideo'];
  /** Authoring controls inside the media, or above the whole screen. */
  tools?: ReactNode;
  front?: ReactNode;
  /** Stays put along the top edge while screens change. */
  progress?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(position);

  useEffect(() => {
    const el = ref.current;
    const back = position < last.current;
    last.current = position;

    if (
      !el ||
      !transition ||
      transition === 'none' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !el.animate
    ) {
      return;
    }

    const motion = el.animate(
      [
        {
          opacity: 0,
          transform:
            transition === 'slide'
              ? 'translateY(' + (back ? -18 : 18) + 'px)'
              : 'none',
        },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 260, easing: 'ease-out' },
    );

    return () => motion.cancel();
  }, [identity, transition, position]);

  if (!screen && !transition) {
    return children;
  }

  const media = visibleMedia(screen);
  const side = media?.side ?? 'left';

  const small =
    media?.mobile?.side ??
    (side === 'inline' || side === 'background' ? side : 'top');

  const fill = hex(screen?.background);

  const tone = (background: boolean): Tone => {
    if (background && media) {
      return lightText(media) ? 'light' : 'dark';
    }

    if (!fill) {
      return 'none';
    }

    return lightText({ overlay: fill }) ? 'light' : 'dark';
  };

  const tight = media ? tone(small === 'background') : tone(false);
  const large = media ? tone(side === 'background') : tone(false);
  const strength = Math.abs(media ? veil(media) : 0) / 100;
  const color = hex(screen?.color);

  const paint = [
    tones.narrow[tight],
    tight === 'none' && large === 'none' ? '' : tones.wide[large],
  ].join(' ');

  // Only the default accent follows the text. A chosen accent stays as it is.
  const plain = !theme?.accent || theme.accent === 'ink';

  return (
    <div
      data-conversation-screen={identity}
      style={
        {
          backgroundColor: fill,
          // Over a picture the held row has the color its text was chosen for.
          '--screen':
            small === 'background' || side === 'background' ? undefined : fill,
        } as CSSProperties
      }
      className="@container relative isolate w-full overflow-clip rounded-[inherit]"
    >
      <div
        ref={ref}
        className={[
          'relative grid min-h-[var(--conversation-height,0px)] min-w-0',
          media && (small === 'top' || small === 'inline')
            ? 'grid-rows-[auto_1fr]'
            : 'grid-rows-1',
          media ? tracks[side] : tracks.background,
        ].join(' ')}
      >
        {media && (
          <div
            data-conversation-media=""
            className={
              'overflow-hidden [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full [&>svg]:rounded-none ' +
              narrow[small] +
              ' ' +
              wide[side]
            }
          >
            <Media media={media} renderVideo={renderVideo} />
            <span
              aria-hidden
              style={
                {
                  backgroundColor:
                    hex(media.overlay) ?? (veil(media) < 0 ? '#000' : '#fff'),
                  '--veil':
                    side === 'background' || media.brightness !== undefined
                      ? strength
                      : 0,
                  '--mveil':
                    small === 'background' || media.brightness !== undefined
                      ? strength
                      : 0,
                } as CSSProperties
              }
              className="pointer-events-none absolute inset-0 opacity-[var(--mveil)] @2xl:opacity-[var(--veil)]"
            />
            {tools}
          </div>
        )}
        <div
          data-tone={tight === large ? large : undefined}
          style={
            color
              ? ({
                  color,
                  '--foreground': color,
                  '--muted-foreground':
                    'color-mix(in oklab,' + color + ' 85%,transparent)',
                } as CSSProperties)
              : undefined
          }
          className={[
            'relative grid min-w-0 content-center',
            screen?.align === 'center' &&
              'text-center [&_[data-conversation-actions]]:justify-center [&_legend]:mx-auto',
            paint,
            // Focused answers stop above the buttons that stay in view.
            '[&_[data-answer]_*]:scroll-mb-(--held)',
            low,
            narrowed,
            plain &&
              (tight !== 'none' || large !== 'none' || color) &&
              '[--primary-foreground:var(--background)] [--primary:var(--foreground)]',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </div>
        {front}
      </div>
      <div
        data-over={media ? 'media' : undefined}
        className={'contents ' + (media ? '' : paint)}
        style={media || !color ? undefined : { color }}
      >
        {progress}
      </div>
    </div>
  );
}
