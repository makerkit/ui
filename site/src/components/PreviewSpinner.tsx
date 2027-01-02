const sizes = {
  screen: 'min-h-dvh',
  preview: 'min-h-72',
  example: 'min-h-32',
};

export default function PreviewSpinner({
  area = 'preview',
}: {
  area?: keyof typeof sizes;
}) {
  return (
    <div
      role="status"
      data-preview-spinner={area}
      className={'grid place-items-center ' + sizes[area]}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.4"
        className={
          'text-foreground/80 ' + (area === 'screen' ? 'size-7' : 'size-6')
        }
      >
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d="M12 2v4"
            transform={`rotate(${i * 45} 12 12)`}
            opacity={(i + 1) / 8}
          />
        ))}
      </svg>
      <span className="sr-only">Loading {area}…</span>
    </div>
  );
}
