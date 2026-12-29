import type { Medicine } from '../types/stockOpname';
import { FORMULARIUM_PART_1, type FormulariumTuple } from './formulariumPart1';
import { FORMULARIUM_PART_2 } from './formulariumPart2';

export const DEPO_PRESETS: string[] = [
  'DEPO FARMASI IGD',
  'DEPO FARMASI IRK',
  'DEPO FARMASI OK',
  'DEPO FARMASI EDELLWEIS',
  'DEPO FARMASI DAHLIA',
  'DEPO FARMASI RAWAT JALAN',
  'GUDANG FARMASI',
];

export const PABRIK_PRESETS: string[] = [
  'Kimia Farma',
  'Kalbe Farma',
  'Dexa Medica',
  'Sanbe Farma',
  'Novell Pharmaceutical',
  'Hexpharm Jaya',
  'Indofarma',
  'Phapros',
  'Bernofarm',
  'Ifars',
  'Pharos',
  'Soho',
  'Otsuka',
  'B. Braun',
  'Cendo',
  'Mersifarma',
  'Erela',
  'Interbat',
  'Fahrenheit',
  'Meprofarm',
  'Otto Pharmaceutical',
  'Combiphar',
  'Merck Indonesia',
  'Sanofi',
  'Novartis',
  'Widatra Bhakti',
];

export const SATUAN_LIST: string[] = [
  'Tablet',
  'Kaplet',
  'Kapsul',
  'Botol',
  'Ampul',
  'Vial',
  'Tube',
  'Suppositoria',
  'Ovula',
  'Softbag',
  'Syringe',
  'Sachet',
  'Strip',
  'Box',
  'Canister',
  'Diskus',
  'Cartridge',
  'Tabung',
  'Pen',
  'Patch',
  'Flacon',
  'Paket',
  'Set',
  'Pcs',
];

const DESCRIPTOR_LABELS = new Set([
  'Analog Insulin Rapid Acting',
  'Analog Insulin Mix',
  'Analog Insulin Long Acting',
  'Probiotik',
  'Suplemen Peluruh Batu Ginjal',
  'Suplemen Daya Tahan Tubuh',
  'Multivitamin Intravena',
  'L-ornithine L-aspartate',
  'Antioksidan',
  'Vitamin Ibu Hamil',
  'Vitamin Anak',
  'Suplemen Tulang',
  'Terapi Penunjang Urologi',
]);

const FORM_TOKEN_REGEX =
  /\b(tab|kapl|kaps|sir|syr|susp|drops?|inj|serb\s+inj|serb|inf|sup|supp|enema|ovula|krim|salep|gel|spray|ih|tts\s+mata|tts\s+telinga|tts\s+hidung|salep\s+mata|gel\s+mata|patch|lar|cairan|MDI|powder|granula|sachet|nasal\s+spray|oral\s+solution|gargle)\b/i;

function normalizeKey(str: string): string {
  return str
    .toLowerCase()
    .replace(/\(g\)/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function extractGenericBaseAndSuffix(namaObat: string): {
  baseName: string;
  suffix: string;
} {
  // Handle combination formulas with "+" (keep full formula as base, extract trailing form keyword)
  if (namaObat.includes('+')) {
    const formMatch = namaObat.match(
      /\s+((?:serb\s+inj|tts\s+mata|tts\s+telinga|salep\s+mata|tab(?:\s+dispersible|\s+hisap|\s+vaginal)?|sir(?:\s+kering)?|susp|inj|inf|ih|krim|ovula|botol|ampul)(?:.*))$/i
    );
    if (formMatch) {
      return {
        baseName: namaObat.slice(0, formMatch.index).trim(),
        suffix: formMatch[1].trim(),
      };
    }
    return { baseName: namaObat.trim(), suffix: '' };
  }

  const formMatch = namaObat.match(FORM_TOKEN_REGEX);
  if (formMatch && formMatch.index !== undefined && formMatch.index > 0) {
    return {
      baseName: namaObat.slice(0, formMatch.index).trim(),
      suffix: namaObat.slice(formMatch.index).trim(),
    };
  }

  return { baseName: namaObat.trim(), suffix: '' };
}

function buildStandaloneBrandName(
  rawBrand: string,
  genericBase: string,
  suffix: string
): string {
  const cleanBrand = rawBrand.trim();
  const brandHasStrength = /\d+(?:[.,]\d+)?\s*(mg|mcg|g|%|IU|mL)/i.test(cleanBrand);
  const brandHasForm =
    /\b(tablet|kapsul|kaplet|tab|kapl|kaps|sir|syr|sirup|susp|drops?|inj|injek|inf|sup|supp|enema|ovula|krim|salep|gel|spray|ih|gargle|diskus|kwikpen|mdi|oral|retard|heavy|ocas|xr)\b/i.test(
      cleanBrand
    );

  // If brand already specifies strength (e.g. "Etanyl 0,05 mg/mL", "Codikaf 10 mg", "Aspilet 80 mg")
  if (brandHasStrength) return cleanBrand;

  // If brand already specifies its dosage form word (e.g. "Dumin Supp", "Sanmol Drops", "Betadine Gargle")
  if (brandHasForm) {
    // Optionally attach strength only if brand has no strength & generic suffix starts with same form + has strength
    const strengthMatch = suffix.match(/(\d+(?:[.,]\d+)?(?:\.\d+)?\s*(?:mg|mcg|g|%|IU)(?:\/[\d.,]*\s*(?:mL|jam|dosis))?)/i);
    if (
      strengthMatch &&
      !/\b(gargle|spray|enema|retard|heavy|ocas|xr|injek|diskus|kwikpen|mdi|sirup|drop|drops)\b/i.test(
        cleanBrand
      )
    ) {
      return `${cleanBrand} ${strengthMatch[1]}`;
    }
    return cleanBrand;
  }

  // Otherwise append generic suffix cleanly (e.g. "Sanmol" + "tab 500 mg" => "Sanmol tab 500 mg")
  if (suffix && normalizeKey(genericBase) !== normalizeKey(cleanBrand)) {
    const shortSuffix = suffix
      .replace(/\s*\((?:i\.m\.|i\.v\.|s\.k\.|Rectal Tube|Program TB|Elektrolit Pekat|gas dalam tabung).*?\)/gi, '')
      .trim();
    return shortSuffix ? `${cleanBrand} ${shortSuffix}` : cleanBrand;
  }

  return cleanBrand;
}

function isSameAsGeneric(rawBrand: string, namaObat: string, genericBase: string): boolean {
  const bNorm = normalizeKey(rawBrand);
  const fullNorm = normalizeKey(namaObat);
  const baseNorm = normalizeKey(genericBase);

  if (!bNorm) return true;
  if (/\(g\)/i.test(rawBrand)) return true;
  if (bNorm === fullNorm || bNorm === baseNorm) return true;

  // Common Indonesian vs English generic spelling pairs (e.g. Paracetamol/Parasetamol, Cefadroksil/Sefadroksil)
  const phonetic = (s: string) =>
    s
      .replace(/ph/g, 'f')
      .replace(/th/g, 't')
      .replace(/y/g, 'i')
      .replace(/c(?=[ei])/g, 's')
      .replace(/c/g, 'k')
      .replace(/x/g, 'ks')
      .replace(/z/g, 's')
      .replace(/(inj|tab|kaps|sir|drop|drops|syr|sup|supp|gel|krim|salep)$/g, '');

  const bp = phonetic(bNorm);
  const gp = phonetic(baseNorm);
  if (bp && gp && (bp === gp || bp === gp + 's' || gp === bp + 's')) return true;

  return false;
}

function expandFormulariumToSeparateItems(tuples: readonly FormulariumTuple[]): Medicine[] {
  const results: Medicine[] = [];
  const seen = new Set<string>();

  const pushUnique = (med: Omit<Medicine, 'id'>) => {
    const dedupeKey = `${med.namaObat.toLowerCase().trim()}|${med.satuan.toLowerCase().trim()}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    results.push({
      id: `rsba_${String(results.length + 1).padStart(4, '0')}`,
      ...med,
    });
  };

  for (const [namaObat, kategori, satuan, rawDagang = '', statusFornas] of tuples) {
    const trimmedDagang = rawDagang.trim();

    // Already-separated descriptor items (e.g. Novorapid, Apidra, Becom-C, Interlac)
    if (!trimmedDagang || DESCRIPTOR_LABELS.has(trimmedDagang)) {
      pushUnique({
        namaObat,
        namaPabrik: '',
        kategori,
        satuan,
        namaDagang: trimmedDagang,
        statusFornas: statusFornas || undefined,
      });
      continue;
    }

    const { baseName, suffix } = extractGenericBaseAndSuffix(namaObat);
    const tokens = trimmedDagang
      .split(/,(?!\d)/)
      .map((t) => t.trim())
      .filter(Boolean);

    const distinctBrands: string[] = [];
    for (const token of tokens) {
      if (isSameAsGeneric(token, namaObat, baseName)) continue;
      distinctBrands.push(token);
    }

    // 1. Add generic medicine entry on its own (without lumping multiple brand names together)
    pushUnique({
      namaObat,
      namaPabrik: '',
      kategori,
      satuan,
      namaDagang: '',
      statusFornas: statusFornas || undefined,
    });

    // 2. Add each distinct brand/product as its own completely separate medicine entry
    for (const brand of distinctBrands) {
      const standaloneName = buildStandaloneBrandName(brand, baseName, suffix);
      pushUnique({
        namaObat: standaloneName,
        namaPabrik: '',
        kategori,
        satuan,
        namaDagang: baseName,
        statusFornas: statusFornas || undefined,
      });
    }
  }

  return results;
}

const ALL_FORMULARIUM = [...FORMULARIUM_PART_1, ...FORMULARIUM_PART_2];

export const DEFAULT_MEDICINE_CATALOG: Medicine[] =
  expandFormulariumToSeparateItems(ALL_FORMULARIUM);

export const KATEGORI_LIST: string[] = Array.from(
  new Set(DEFAULT_MEDICINE_CATALOG.map((m) => m.kategori))
);
