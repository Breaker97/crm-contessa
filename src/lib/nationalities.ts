export interface NationalityOption {
  name: string;
  flag: string;
  code: string;
}

export const TOP_NATIONALITIES: NationalityOption[] = [
  { name: "India", flag: "🇮🇳", code: "IN" },
  { name: "Pakistan", flag: "🇵🇰", code: "PK" },
  { name: "Bangladesh", flag: "🇧🇩", code: "BD" },
  { name: "Nepal", flag: "🇳🇵", code: "NP" },
];

export const OTHER_NATIONALITIES: NationalityOption[] = [
  { name: "Afghanistan", flag: "🇦🇫", code: "AF" },
  { name: "Algeria", flag: "🇩🇿", code: "DZ" },
  { name: "Australia", flag: "🇦🇺", code: "AU" },
  { name: "Bahrain", flag: "🇧🇭", code: "BH" },
  { name: "Canada", flag: "🇨🇦", code: "CA" },
  { name: "China", flag: "🇨🇳", code: "CN" },
  { name: "Egypt", flag: "🇪🇬", code: "EG" },
  { name: "Ethiopia", flag: "🇪🇹", code: "ET" },
  { name: "France", flag: "🇫🇷", code: "FR" },
  { name: "Germany", flag: "🇩🇪", code: "DE" },
  { name: "Ghana", flag: "🇬🇭", code: "GH" },
  { name: "Indonesia", flag: "🇮🇩", code: "ID" },
  { name: "Iran", flag: "🇮🇷", code: "IR" },
  { name: "Iraq", flag: "🇮🇶", code: "IQ" },
  { name: "Italy", flag: "🇮🇹", code: "IT" },
  { name: "Jordan", flag: "🇯🇴", code: "JO" },
  { name: "Kenya", flag: "🇰🇪", code: "KE" },
  { name: "Kuwait", flag: "🇰🇼", code: "KW" },
  { name: "Lebanon", flag: "🇱🇧", code: "LB" },
  { name: "Malaysia", flag: "🇲🇾", code: "MY" },
  { name: "Morocco", flag: "🇲🇦", code: "MA" },
  { name: "Myanmar", flag: "🇲🇲", code: "MM" },
  { name: "Nigeria", flag: "🇳🇬", code: "NG" },
  { name: "Oman", flag: "🇴🇲", code: "OM" },
  { name: "Palestine", flag: "🇵🇸", code: "PS" },
  { name: "Philippines", flag: "🇵🇭", code: "PH" },
  { name: "Qatar", flag: "🇶🇦", code: "QA" },
  { name: "Russia", flag: "🇷🇺", code: "RU" },
  { name: "Saudi Arabia", flag: "🇸🇦", code: "SA" },
  { name: "South Africa", flag: "🇿🇦", code: "ZA" },
  { name: "Spain", flag: "🇪🇸", code: "ES" },
  { name: "Sri Lanka", flag: "🇱🇰", code: "LK" },
  { name: "Sudan", flag: "🇸🇩", code: "SD" },
  { name: "Syria", flag: "🇸🇾", code: "SY" },
  { name: "Thailand", flag: "🇹🇭", code: "TH" },
  { name: "Tunisia", flag: "🇹🇳", code: "TN" },
  { name: "Turkey", flag: "🇹🇷", code: "TR" },
  { name: "Uganda", flag: "🇺🇬", code: "UG" },
  { name: "Ukraine", flag: "🇺🇦", code: "UA" },
  { name: "United Arab Emirates", flag: "🇦🇪", code: "AE" },
  { name: "United Kingdom", flag: "🇬🇧", code: "GB" },
  { name: "United States", flag: "🇺🇸", code: "US" },
  { name: "Uzbekistan", flag: "🇺🇿", code: "UZ" },
  { name: "Vietnam", flag: "🇻🇳", code: "VN" },
  { name: "Yemen", flag: "🇾🇪", code: "YE" },
];

export const ALL_NATIONALITIES: NationalityOption[] = [
  ...TOP_NATIONALITIES,
  ...OTHER_NATIONALITIES,
];

const ALIAS_MAP: Record<string, string> = {
  indian: "india",
  pakistani: "pakistan",
  bangladeshi: "bangladesh",
  nepali: "nepal",
  nepalese: "nepal",
  emirati: "united arab emirates",
  uae: "united arab emirates",
  egyptian: "egypt",
  filipino: "philippines",
  philippine: "philippines",
  "sri lankan": "sri lanka",
  saudi: "saudi arabia",
  british: "united kingdom",
  uk: "united kingdom",
  american: "united states",
  usa: "united states",
  syrian: "syria",
  jordanian: "jordan",
  lebanese: "lebanon",
  moroccan: "morocco",
  sudanese: "sudan",
  yemeni: "yemen",
  turkish: "turkey",
  indonesian: "indonesia",
};

export function getNationalityCode(nationality?: string | null): string | null {
  if (!nationality) return null;
  const raw = nationality.trim().toLowerCase();
  if (!raw) return null;
  const resolved = ALIAS_MAP[raw] ?? raw;
  const match = ALL_NATIONALITIES.find(
    (n) => n.name.toLowerCase() === resolved || n.code.toLowerCase() === raw
  );
  return match ? match.code.toLowerCase() : null;
}

export function getNationalityFlag(nationality?: string | null): string {
  if (!nationality) return "";
  const raw = nationality.trim().toLowerCase();
  if (!raw) return "";
  const resolved = ALIAS_MAP[raw] ?? raw;
  const match = ALL_NATIONALITIES.find(
    (n) => n.name.toLowerCase() === resolved || n.code.toLowerCase() === raw
  );
  return match?.flag ?? "🌍";
}

export function formatNationalityWithFlag(
  nationality?: string | null
): string {
  if (!nationality?.trim()) return "—";
  const flag = getNationalityFlag(nationality);
  return flag ? `${flag} ${nationality.trim()}` : nationality.trim();
}
