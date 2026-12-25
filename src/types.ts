export type Status = 'none' | 'booked' | 'action' | 'warning' | 'check';
export type Kind = 'travel' | 'food' | 'sight' | 'nightlife' | 'stay' | 'market' | 'key';
export interface Place { name: string; city: string; address: string; mapQuery?: string }
export interface Code { label: string; value: string; person?: string }
export interface Item {
  id: string; day: string; start: string; end: string | null; title: string; notes: string;
  type: Kind; status: Status; statusNote?: string; places: string[]; tier: string[];
  option?: string; people?: string[]; price?: string; codes?: Code[]; phone?: string;
  check?: string; alert?: string; suggested?: boolean;
  transport?: 'train' | 'flight'; transportTo?: string;
  /** Keys into `apps`, the one it was booked with first. */
  app?: string[]; checkIn?: CheckIn;
  /** Offer the ticket button on something that is neither a train nor a flight. */
  ticket?: boolean;
}
/** Online check-in, in hours before departure. `app` is a key into `apps`.
 *  `remind` is when a calendar alarm should ring, in the departure city's time. */
export interface CheckIn { opens: number; closes: number; app: string; note?: string; remind?: string }
export interface Airport { code: string; city: string; terminal: string; tz: string }
export interface Flight {
  id: string; people: string[]; day: string; airline: string; number: string;
  from: Airport; to: Airport; depart: string; arrive: string; status: Status;
  code: string; notes?: string; warning?: string; app?: string[]; checkIn?: CheckIn;
}
export interface Stay {
  place: string; checkIn: string; checkOut: string; checkInTime: string; checkOutTime: string;
  doorCode: string; wifiName: string; wifiPassword: string; notes: string;
}
export interface City {
  id: string; name: string; country: string; accent: string; from: string; stay: Stay;
  daylight: string; gettingAround: string; headsUp: string;
  more: { title: string; text: string }[]; backups: string[];
  food?: { meal: string; ideas: string[] }[];
}
export interface Option { id: string; tab: string; facts: [string, string][] }
export interface Mission {
  city: string; country: string; name: string; address: string;
  phone: string; afterHours: string; note?: string; local: { label: string; phone: string }[];
}
export interface EmergencyInfo {
  number: string; numberText: string; missions: Mission[];
  helpline: { label: string; phone: string; note: string }; source: string;
}
/** `open` is a web address the app claims, `store` its App Store page, `android` its package name. */
export interface App { name: string; open: string; store: string; android: string }
export interface Trip {
  title: string; timezone: string;
  people: { id: string; name: string }[];
  travelLegs: { needFlightTo: string; outDay: string; homeDay: string; home?: Record<string, string> };
  days: { date: string; title: string; city: string }[];
  cities: City[];
  options: { days: string[]; list: Option[] };
  reminders: { people: string[]; day: string; from: string; until: string; text: string }[];
  flights: Flight[];
  places: Record<string, Place>;
  items: Item[];
  emergency?: EmergencyInfo;
  apps?: Record<string, App>;
  links?: { label: string; url: string }[];
}
