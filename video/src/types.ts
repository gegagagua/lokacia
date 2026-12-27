export type Visual =
  /** Phone with a business page: the visitor picks a service and an hour, then books. */
  | { type: "page"; name: string; address: string; services: { name: string; price: string }[]; pickService: number; hours: string[]; busyHours?: number[]; pickHour: number; button: string; done: string }
  /** Salon day: one column per person. `release` shows a cancelled hour that somebody else takes. */
  | { type: "slots"; people: string[]; hours: string[]; busy: [number, number][]; pick: [number, number]; mode?: "pick" | "release"; freeLabel: string; pickLabel: string; cancelLabel?: string }
  | { type: "sms"; header: string; messages: { text: string; time: string }[] }
  /** Internet cafe: several seats booked together. */
  | { type: "seats"; count: number; perRow: number; busy: number[]; pick: number[]; summary: string; total: string }
  /** Cottage: a month of nights, a stay picked. */
  | { type: "nights"; month: string; weekdays: string[]; offset: number; days: number; busy: number[]; from: number; to: number; summary: string; total: string }
  | { type: "qr"; title: string; url: string; encode: string }
  | { type: "prices"; plans: { name: string; price: string; per?: string; note: string; pick?: boolean }[] }
  | { type: "rows"; title?: string; rows: { label: string; value: string; note?: string }[] };

export type Point = { title: string; /** Subtitle for this scene (burned in and exported as .srt). Aim for 60 characters or fewer. */ caption?: string; visual: Visual };

export type Script = {
  id: string;
  hook: string;
  hookSub?: string;
  /** Typed into the address pill on the opening scene, e.g. "lokacia.ge/niavi". */
  hookUrl?: string;
  hookCaption?: string;
  points: Point[];
  cta: { title: string; url: string; sub?: string; caption?: string };
  /** File under public/. Defaults to "audio/music-bed.wav"; false = silent. */
  music?: string | false;
  musicVolume?: number;
  sfx?: boolean;
};
