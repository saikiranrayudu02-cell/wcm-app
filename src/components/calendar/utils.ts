export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const PLACE_ABBREVIATIONS: Record<string, string> = {
  // Andhra Pradesh
  amp: "Amalapuram",
  amalapuram: "Amalapuram",
  kkd: "Kakinada",
  kakinada: "Kakinada",
  rjy: "Rajahmundry",
  rajahmundry: "Rajahmundry",
  rajamahendravaram: "Rajamahendravaram",
  vja: "Vijayawada",
  vijayawada: "Vijayawada",
  bza: "Vijayawada",
  vsp: "Visakhapatnam",
  vizag: "Visakhapatnam",
  visakhapatnam: "Visakhapatnam",
  vtz: "Visakhapatnam",
  gnt: "Guntur",
  guntur: "Guntur",
  nlr: "Nellore",
  nellore: "Nellore",
  tpt: "Tirupati",
  tirupati: "Tirupati",
  knl: "Kurnool",
  kurnool: "Kurnool",
  cdp: "Kadapa",
  kadapa: "Kadapa",
  atp: "Anantapur",
  anantapur: "Anantapur",
  ong: "Ongole",
  ongole: "Ongole",
  elr: "Eluru",
  eluru: "Eluru",
  bvrm: "Bhimavaram",
  bhimavaram: "Bhimavaram",
  mtm: "Machilipatnam",
  machilipatnam: "Machilipatnam",
  sklm: "Srikakulam",
  srikakulam: "Srikakulam",
  vzm: "Vizianagaram",
  vizianagaram: "Vizianagaram",
  nrt: "Narasaraopet",
  narasaraopet: "Narasaraopet",
  tnk: "Tanuku",
  tanuku: "Tanuku",
  tpg: "Tadepalligudem",
  tadepalligudem: "Tadepalligudem",
  plk: "Palakollu",
  palakollu: "Palakollu",
  nsr: "Narsapur",
  narsapur: "Narsapur",
  ktp: "Kothapeta",
  kothapeta: "Kothapeta",
  mcp: "Mummidivaram",
  mummidivaram: "Mummidivaram",
  rjm: "Razole",
  razole: "Razole",
  rmd: "Ramachandrapuram",
  rcp: "Ramachandrapuram",
  ramachandrapuram: "Ramachandrapuram",
  mdp: "Mandapeta",
  mandapeta: "Mandapeta",
  pdp: "Peddapuram",
  peddapuram: "Peddapuram",
  sml: "Samalkot",
  samalkot: "Samalkot",
  tni: "Tuni",
  tuni: "Tuni",
  ptp: "Pithapuram",
  pithapuram: "Pithapuram",
  jgg: "Jaggampeta",
  jaggampeta: "Jaggampeta",
  prp: "Prathipadu",
  prathipadu: "Prathipadu",
  rvp: "Ravulapalem",
  ravulapalem: "Ravulapalem",
  akp: "Anakapalle",
  anakapalle: "Anakapalle",
  ctr: "Chittoor",
  chittoor: "Chittoor",
  ndl: "Nandyal",
  nandyal: "Nandyal",
  ten: "Tenali",
  tenali: "Tenali",
  bpt: "Bapatla",
  bapatla: "Bapatla",
  gdv: "Gudivada",
  gudivada: "Gudivada",
  pdr: "Proddatur",
  proddatur: "Proddatur",
  hdp: "Hindupur",
  hindupur: "Hindupur",
  adn: "Adoni",
  adoni: "Adoni",

  // Telangana
  hyd: "Hyderabad",
  hyderabad: "Hyderabad",
  sec: "Secunderabad",
  secunderabad: "Secunderabad",
  wgl: "Warangal",
  warangal: "Warangal",
  nzb: "Nizamabad",
  nizamabad: "Nizamabad",
  khm: "Khammam",
  khammam: "Khammam",
  krm: "Karimnagar",
  karimnagar: "Karimnagar",
  mbn: "Mahabubnagar",
  mahabubnagar: "Mahabubnagar",
  nlg: "Nalgonda",
  nalgonda: "Nalgonda",
  adb: "Adilabad",
  adilabad: "Adilabad",
  sdd: "Siddipet",
  siddipet: "Siddipet",
  sry: "Suryapet",
  suryapet: "Suryapet",
  mrg: "Miryalaguda",
  miryalaguda: "Miryalaguda",
  rmg: "Ramagundam",
  ramagundam: "Ramagundam",

  // Tamil Nadu
  che: "Chennai",
  maa: "Chennai",
  chennai: "Chennai",
  cbe: "Coimbatore",
  coimbatore: "Coimbatore",
  mdu: "Madurai",
  madurai: "Madurai",
  try: "Tiruchirappalli",
  trichy: "Tiruchirappalli",
  slm: "Salem",
  salem: "Salem",
  erd: "Erode",
  erode: "Erode",
  vlr: "Vellore",
  vellore: "Vellore",
  tut: "Thoothukudi",
  thoothukudi: "Thoothukudi",
  tnv: "Tirunelveli",
  tirunelveli: "Tirunelveli",
  ngl: "Nagercoil",
  nagercoil: "Nagercoil",

  // Karnataka & Metros
  blr: "Bengaluru",
  bng: "Bengaluru",
  bangalore: "Bengaluru",
  bengaluru: "Bengaluru",
  mys: "Mysuru",
  mysore: "Mysuru",
  mysuru: "Mysuru",
  mum: "Mumbai",
  bom: "Mumbai",
  mumbai: "Mumbai",
  pne: "Pune",
  pune: "Pune",
  del: "Delhi",
  delhi: "Delhi",
  kol: "Kolkata",
  ccu: "Kolkata",
  kolkata: "Kolkata",
};

const KNOWN_STATES = new Set([
  "andhra pradesh",
  "telangana",
  "tamil nadu",
  "karnataka",
  "kerala",
  "odisha",
  "maharashtra",
]);

export function normalizePlaceName(raw?: string | null): string {
  if (!raw) return "";
  const cleaned = raw.trim();
  if (!cleaned) return "";

  const key = cleaned.toLowerCase();
  if (PLACE_ABBREVIATIONS[key]) return PLACE_ABBREVIATIONS[key];

  const alphaKey = key.replace(/[^a-z]/g, "");
  if (PLACE_ABBREVIATIONS[alphaKey]) return PLACE_ABBREVIATIONS[alphaKey];

  return cleaned
    .split(/\s+/)
    .map((word) => {
      if (word.startsWith("(") && word.endsWith(")")) {
        const inner = word.slice(1, -1);
        const innerKey = inner.toLowerCase();
        const expanded =
          PLACE_ABBREVIATIONS[innerKey] ||
          inner.charAt(0).toUpperCase() + inner.slice(1).toLowerCase();
        return `(${expanded})`;
      }
      const lower = word.toLowerCase();
      if (PLACE_ABBREVIATIONS[lower]) return PLACE_ABBREVIATIONS[lower];
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Extracts village/town name preferring authoritative structured fields.
 * Never returns State or Part/Region as a village, and never invents missing geo info.
 */
export function extractVillageTownName(item: any): string {
  if (!item) return "Location Not Specified";

  const knownState = (item.state || item.verificationSheet?.state || "").trim().toLowerCase();
  const knownDistrict = (item.district || item.verificationSheet?.district || "").trim().toLowerCase();

  // 1. Authoritative structured village/city/town fields
  const structuredVillage =
    item.village ||
    item.town ||
    item.city ||
    item.verificationSheet?.village ||
    item.verificationSheet?.town ||
    item.verificationSheet?.city;
  if (structuredVillage && typeof structuredVillage === "string" && structuredVillage.trim()) {
    const low = structuredVillage.trim().toLowerCase();
    if (!KNOWN_STATES.has(low) && low !== knownState) {
      return normalizePlaceName(structuredVillage);
    }
  }

  // Controlled legacy delimited string parser
  const pickVillageFromDelimited = (raw: string): string | null => {
    const sep = raw.includes("/") ? "/" : raw.includes(",") ? "," : null;
    if (!sep) {
      const low = raw.trim().toLowerCase();
      if (KNOWN_STATES.has(low) || low === knownState) return null;
      return normalizePlaceName(raw);
    }
    const parts = raw.split(sep).map((p: string) => p.trim()).filter(Boolean);
    if (parts.length === 0) return null;
    if (parts.length === 2) {
      const p0Low = parts[0].toLowerCase();
      const p1Low = parts[1].toLowerCase();
      if (KNOWN_STATES.has(p0Low) || p0Low === knownState) {
        return KNOWN_STATES.has(p1Low) ? null : normalizePlaceName(parts[1]);
      }
      return normalizePlaceName(parts[0]);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const low = parts[i].toLowerCase();
      if (!KNOWN_STATES.has(low) && low !== knownState && low !== knownDistrict) {
        return normalizePlaceName(parts[i]);
      }
    }
    return null;
  };

  // 2. meetingCity (controlled fallback)
  if (
    item.meetingCity &&
    typeof item.meetingCity === "string" &&
    item.meetingCity.trim() &&
    item.meetingCity !== "Main Location" &&
    item.meetingCity !== "Location"
  ) {
    const picked = pickVillageFromDelimited(item.meetingCity.trim());
    if (picked) return picked;
  }

  // 3. stateDistrictCity (VerificationSheet legacy format)
  const sdc = item.stateDistrictCity || item.verificationSheet?.stateDistrictCity;
  if (sdc && typeof sdc === "string" && sdc.trim()) {
    const picked = pickVillageFromDelimited(sdc.trim());
    if (picked) return picked;
  }

  // 4. location (MeetingConfirmation)
  if (item.location && typeof item.location === "string" && item.location.trim()) {
    const picked = pickVillageFromDelimited(item.location.trim());
    if (picked) return picked;
  }

  return "Location Not Specified";
}

/**
 * Extracts district cleanly from authoritative fields first, then controlled delimited fallback.
 */
export function extractDistrictName(item: any): string {
  if (!item) return "";
  const directDistrict = item.district || item.verificationSheet?.district;
  if (directDistrict && directDistrict !== "General District" && directDistrict.trim()) {
    return normalizePlaceName(directDistrict);
  }
  const sdc =
    item.stateDistrictCity ||
    item.verificationSheet?.stateDistrictCity ||
    item.meetingCity;
  if (sdc && typeof sdc === "string") {
    const sep = sdc.includes("/") ? "/" : sdc.includes(",") ? "," : null;
    if (sep) {
      const parts = sdc.split(sep).map((p: string) => p.trim()).filter(Boolean);
      if (parts.length >= 3) {
        const candidate = parts[1];
        return KNOWN_STATES.has(candidate.toLowerCase()) ? "" : normalizePlaceName(candidate);
      }
      if (parts.length === 2) {
        const p1Low = parts[1].toLowerCase();
        if (!KNOWN_STATES.has(p1Low)) return normalizePlaceName(parts[1]);
      }
    }
  }
  return "";
}

export function extractMeetingDuration(booking: any): { numberOfDays: number; datesLabel: string } {
  if (!booking) return { numberOfDays: 1, datesLabel: "1 Day" };
  const directDays = booking.verificationSheet?.numberOfDays;
  if (typeof directDays === "number" && directDays > 0) {
    return {
      numberOfDays: directDays,
      datesLabel: booking.verificationSheet?.meetingDates || booking.meetingDateStr || `${directDays} Day Meeting`,
    };
  }
  const dateStr = booking.verificationSheet?.meetingDates || booking.meetingDateStr || "";
  if (typeof dateStr === "string" && dateStr.includes(",")) {
    const count = dateStr.split(",").filter((s) => s.trim().length > 0).length;
    if (count > 1) return { numberOfDays: count, datesLabel: dateStr };
  }
  return { numberOfDays: 1, datesLabel: dateStr || "1 Day" };
}

/**
 * Parses an authoritative scheduled meeting date (YYYY-MM-DD, DD-MM-YYYY, or scheduled Date) in Asia/Kolkata.
 * NEVER substitutes createdAt / submittedAt / approvedAt timestamps.
 */
export function parseScheduledDateKeyIST(dateStr?: string | null, scheduledDate?: Date | string | null): string {
  if (dateStr && typeof dateStr === "string") {
    const trimmed = dateStr.trim();
    const matchIso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchIso) return `${matchIso[1]}-${matchIso[2]}-${matchIso[3]}`;

    const matchDmy = trimmed.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (matchDmy) {
      return `${matchDmy[3]}-${matchDmy[2].padStart(2, "0")}-${matchDmy[1].padStart(2, "0")}`;
    }

    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    }
  }

  if (scheduledDate) {
    const parsed = new Date(scheduledDate);
    if (!isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(parsed);
    }
  }

  return "";
}

export function getTodayISTKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
