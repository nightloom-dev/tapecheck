const SHAPES = {
  play: "M7 4.5v15l13-7.5z",
  stop: "M6 6h12v12H6z",
  tab: "M3 5h18v14H3zM5.2 9.5v7.3h13.6V9.5z",
  mic: "M12 3a3.5 3.5 0 0 0-3.5 3.5V11a3.5 3.5 0 0 0 7 0V6.5A3.5 3.5 0 0 0 12 3zM5.5 10.5v.7a6.5 6.5 0 0 0 5.4 6.4V21h2.2v-3.4a6.5 6.5 0 0 0 5.4-6.4v-.7h-2.2v.5a4.3 4.3 0 0 1-8.6 0v-.5z",
  file: "M5 3h9l5 5v13H5zM12.8 5.2v4h4z",
  check: "M10.5 3.5a7 7 0 1 0 4.2 12.6l4.7 4.7 1.9-1.9-4.7-4.7a7 7 0 0 0-6.1-10.7zm0 2.6a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 0 1 0-8.8z",
  lines: "M4 5h16v2.4H4zM4 10.8h16v2.4H4zM4 16.6h10V19H4z",
  back: "m14.5 4.5 2 2L11 12l5.5 5.5-2 2L7 12z",
  next: "m9.5 4.5-2 2L13 12l-5.5 5.5 2 2L17 12z",
  close: "m6.4 4.5 5.6 5.6 5.6-5.6 1.9 1.9-5.6 5.6 5.6 5.6-1.9 1.9-5.6-5.6-5.6 5.6-1.9-1.9 5.6-5.6-5.6-5.6z",
  page: "M4 4h7v2.4H6.4v11.2h11.2V13H20v7H4zM13.5 4H20v6.5h-2.4V8.1l-6 6-1.7-1.7 6-6h-2.4z",
} as const;

export type IconName = keyof typeof SHAPES;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={SHAPES[name]} fillRule="evenodd" />
  </svg>
);

/** What stands on a key: a picture, a name and a few words about it. */
export const Cap = ({ icon, name, note }: { icon: IconName; name: string; note?: string }) => (
  <span className="cap">
    <Icon name={icon} />
    <span className="kn">{name}</span>
    {note && <span className="kd">{note}</span>}
  </span>
);
