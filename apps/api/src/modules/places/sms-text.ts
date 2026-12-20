import { MONTHS_KA, tbilisiDate, tbilisiTime, type PlaceSmsKind } from '@lokacia/contracts';

/** "25 დეკ, 15:00" */
export function smsWhen(d: Date) {
  const date = tbilisiDate(d);
  return `${Number(date.slice(8, 10))} ${MONTHS_KA[Number(date.slice(5, 7)) - 1]!.slice(0, 3)}, ${tbilisiTime(d)}`;
}

/** Georgian letters force UCS-2: 70 characters in a single message, 67 per part when split. */
export function smsSegments(text: string) {
  // eslint-disable-next-line no-control-regex
  const gsm = /^[\x0A\x0D\x20-\x5A\x5F\x61-\x7A]*$/.test(text);
  const [single, multi] = gsm ? [160, 153] : [70, 67];
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
}

/**
 * Message texts never contain anything the visitor typed (name, note): the booking form is public, so free text
 * would let a stranger send arbitrary messages to any phone.
 */
export function smsText(kind: PlaceSmsKind, v: { place: string; when: string; link: string; panel: string }) {
  const place = v.place.length > 30 ? `${v.place.slice(0, 29)}…` : v.place;
  switch (kind) {
    case 'confirm':
      return `${place}: ჩაწერილი ხართ, ${v.when}. მისამართი და გაუქმება: ${v.link}`;
    case 'reminder':
      return `${place}: შეხსენება, გელოდებით ${v.when}. ${v.link}`;
    case 'cancelled':
      return `${place}: თქვენი ჩაწერა გაუქმდა (${v.when}). ${v.link}`;
    case 'owner_new':
      return `ახალი ჩაწერა: ${v.when}. ${v.panel}`;
    case 'owner_cancelled':
      return `კლიენტმა გააუქმა: ${v.when}. ${v.panel}`;
  }
}
