export interface TroleyTemplateItem {
  itemKey: string;
  laci: string;
  namaBarang: string;
  satuan: string;
  standar: number;
}

export interface TroleyRoom {
  id: string;
  nama: string;
  tipe: 'troli' | 'tas';
  tabelLabel: string;
  templateId: 'tabel1' | 'tabel2' | 'tabel3' | 'tabel4' | 'tabel5' | 'tabel6';
  laciList: string[];
  items: TroleyTemplateItem[];
}

type RawItem = [namaBarang: string, satuan: string, standar: number];

function buildItems(
  templateId: string,
  sections: Array<{ laci: string; rows: RawItem[] }>
): { laciList: string[]; items: TroleyTemplateItem[] } {
  const laciList = sections.map((s) => s.laci);
  const items: TroleyTemplateItem[] = [];
  sections.forEach((section, sIdx) => {
    section.rows.forEach(([namaBarang, satuan, standar], rIdx) => {
      items.push({
        itemKey: `${templateId}_s${sIdx}_r${rIdx}`,
        laci: section.laci,
        namaBarang,
        satuan,
        standar,
      });
    });
  });
  return { laciList, items };
}

const CAIRAN_LACI_3: RawItem[] = [
  ['INFUS NaCL 0,9% 100 ML', 'BUAH', 2],
  ['INFUS NaCL 0,9% 500 ML', 'BUAH', 2],
];

const CAIRAN_LACI_4: RawItem[] = [
  ['RINGER LACTATE 500 ML', 'BUAH', 5],
  ['INFUS D10% 500 ML', 'BUAH', 2],
  ['INFUS GELATIN', 'BUAH', 2],
  ['INFUS HES', 'BUAH', 1],
];

const IV_LINE_DEWASA: RawItem[] = [
  ['ALKOHOL SWAB', 'BUAH', 5],
  ['EKG ELEKTRODA', 'BUAH', 6],
  ['HYPAFIX 50 CM', 'BUAH', 1],
  ['INFUS SET MAKRO', 'BUAH', 2],
  ['INFUS SET MIKRO', 'BUAH', 2],
  ['IV CATHETER NO.18', 'BUAH', 2],
  ['IV CATHETER NO.20', 'BUAH', 2],
  ['IV CATHETER NO.22', 'BUAH', 2],
  ['IV CATHETER NO.24', 'BUAH', 2],
  ['SYRINGE 1Cc', 'BUAH', 5],
  ['SYRINGE 3Cc', 'BUAH', 5],
  ['SYRINGE 5Cc', 'BUAH', 5],
  ['SYRINGE 10Cc', 'BUAH', 5],
  ['SYRINGE 20Cc', 'BUAH', 2],
  ['TRANSFUSI SET', 'BUAH', 2],
];

const INTUBASI_DEWASA: RawItem[] = [
  ['ETT NO. 6', 'BUAH', 1],
  ['ETT NO. 6,5', 'BUAH', 1],
  ['ETT NO. 7', 'BUAH', 1],
  ['ETT NO. 7,5', 'BUAH', 1],
  ['GUEDEL AIRWAYS NO. 3', 'BUAH', 1],
  ['GUEDEL AIRWAYS NO. 4', 'BUAH', 1],
  ['SARUNG TANGAN NON STERIL', 'PASANG', 20],
  ['SARUNG TANGAN NO. 7', 'BUAH', 1],
  ['SARUNG TANGAN NO. 7,5', 'BUAH', 1],
  ['STYLET DEWASA', 'BUAH', 1],
  ['SUCTION CATHETER NO. 10', 'BUAH', 1],
  ['SUCTION CATHETER NO. 12', 'BUAH', 1],
  ['SUCTION CATHETER NO. 14', 'BUAH', 1],
  ['MICROPORE', 'BUAH', 1],
];

const TEMPLATES = {
  // Tabel 1: NICU & Neonatal (Halaman 3-4)
  tabel1: buildItems('tabel1', [
    {
      laci: 'Laci 1 : Obat Life Saving',
      rows: [
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['FENOBARBITAL 50mg/mL INJEKSI', 'AMPUL', 2],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    {
      laci: 'Laci 2 : IV Line Set',
      rows: [
        ['ALKOHOL SWAB', 'BUAH', 5],
        ['EKG ELEKTRODA BAYI', 'BUAH', 6],
        ['HYPAFIX 50 CM', 'BUAH', 1],
        ['INFUS SET MAKRO', 'BUAH', 2],
        ['INFUS SET MIKRO', 'BUAH', 2],
        ['IV CATHETER NO.26', 'BUAH', 2],
        ['SYRINGE 1Cc', 'BUAH', 5],
        ['SYRINGE 3Cc', 'BUAH', 5],
        ['SYRINGE 5Cc', 'BUAH', 5],
        ['SYRINGE 10Cc', 'BUAH', 5],
        ['SYRINGE 20Cc', 'BUAH', 2],
        ['TRANSFUSI SET', 'BUAH', 2],
      ],
    },
    { laci: 'Laci 3 : Cairan Infus', rows: CAIRAN_LACI_3 },
    { laci: 'Laci 4 : Cairan Infus', rows: CAIRAN_LACI_4 },
    {
      laci: 'Laci 5 : Intubasi Set',
      rows: [
        ['ETT NO. 2', 'BUAH', 1],
        ['ETT NO. 2,5', 'BUAH', 1],
        ['ETT NO. 3', 'BUAH', 1],
        ['ETT NO. 3,5', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 00', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 1', 'BUAH', 1],
        ['LARINGEAL MASK AIRWAY', 'BUAH', 1],
        ['SARUNG TANGAN NON STERIL', 'PASANG', 20],
        ['SARUNG TANGAN NO. 7', 'BUAH', 1],
        ['SARUNG TANGAN NO. 7,5', 'BUAH', 1],
        ['STYLET NEO', 'BUAH', 1],
        ['SUCTION CATHETER NO. 6', 'BUAH', 1],
        ['SUCTION CATHETER NO. 8', 'BUAH', 1],
        ['SUCTION CATHETER NO. 10', 'BUAH', 1],
        ['MICROPORE', 'BUAH', 1],
      ],
    },
  ]),

  // Tabel 2: Flamboyan (Halaman 4-5)
  tabel2: buildItems('tabel2', [
    {
      laci: 'Laci 1 : Obat Life Saving',
      rows: [
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['DEXTROSE 40%', 'VIAL', 2],
        ['DIAZEPAM 5mg/mL INJEKSI', 'AMPUL', 2],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['MGSO4 40%', 'BUAH', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    { laci: 'Laci 2 : IV Line Set', rows: IV_LINE_DEWASA },
    { laci: 'Laci 3 : Cairan Infus', rows: CAIRAN_LACI_3 },
    { laci: 'Laci 4 : Cairan Infus', rows: CAIRAN_LACI_4 },
    { laci: 'Laci 5 : Intubasi Set', rows: INTUBASI_DEWASA },
  ]),

  // Tabel 3: Anggrek, Anyelir, Bougenville, HD, ICU I, ICU II, Kenanga, Mahkota, Melati, Stroke Unit (Halaman 6-7)
  tabel3: buildItems('tabel3', [
    {
      laci: 'Laci 1 : Obat Life Saving',
      rows: [
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['DEXTROSE 40%', 'VIAL', 2],
        ['DIAZEPAM 5mg/mL INJEKSI', 'AMPUL', 2],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    { laci: 'Laci 2 : IV Line Set', rows: IV_LINE_DEWASA },
    { laci: 'Laci 3 : Cairan Infus', rows: CAIRAN_LACI_3 },
    { laci: 'Laci 4 : Cairan Infus', rows: CAIRAN_LACI_4 },
    { laci: 'Laci 5 : Intubasi Set', rows: INTUBASI_DEWASA },
  ]),

  // Tabel 4: Dahlia, Edelweis, Kemuning, Mawar, Pemulihan IBS, PICU, Poli Jantung, Radiologi, Resusitasi IGD, Teratai, Thalasemia, Wing-transit (Halaman 7-8)
  tabel4: buildItems('tabel4', [
    {
      laci: 'Laci 1 : Obat Life Saving',
      rows: [
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['DEXTROSE 40%', 'BUAH', 2],
        ['DIAZEPAM 5mg/2,5mL ENEMA', 'PCS', 2],
        ['DIAZEPAM 5mg/mL INJEKSI', 'AMPUL', 2],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    { laci: 'Laci 2 : IV Line Set', rows: IV_LINE_DEWASA },
    { laci: 'Laci 3 : Cairan Infus', rows: CAIRAN_LACI_3 },
    { laci: 'Laci 4 : Cairan Infus', rows: CAIRAN_LACI_4 },
    {
      laci: 'Laci 5 : Intubasi Set',
      rows: [
        ['ETT NO. 2', 'BUAH', 1],
        ['ETT NO. 2,5', 'BUAH', 1],
        ['ETT NO. 3', 'BUAH', 1],
        ['ETT NO. 3,5', 'BUAH', 1],
        ['ETT NO. 4', 'BUAH', 1],
        ['ETT NO. 4,5', 'BUAH', 1],
        ['ETT NO. 5', 'BUAH', 1],
        ['ETT NO. 5,5', 'BUAH', 1],
        ['ETT NO. 6', 'BUAH', 1],
        ['ETT NO. 6,5', 'BUAH', 1],
        ['ETT NO. 7', 'BUAH', 1],
        ['ETT NO. 7,5', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 1', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 2', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 3', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 4', 'BUAH', 1],
        ['SARUNG TANGAN NON STERIL', 'PASANG', 20],
        ['SARUNG TANGAN NO. 7', 'BUAH', 1],
        ['SARUNG TANGAN NO. 7,5', 'BUAH', 1],
        ['STYLET ANAK', 'BUAH', 1],
        ['STYLET DEWASA', 'BUAH', 1],
        ['SUCTION CATHETER NO. 6', 'BUAH', 1],
        ['SUCTION CATHETER NO. 8', 'BUAH', 1],
        ['SUCTION CATHETER NO. 10', 'BUAH', 1],
        ['SUCTION CATHETER NO. 12', 'BUAH', 1],
        ['SUCTION CATHETER NO. 14', 'BUAH', 1],
        ['MICROPORE', 'BUAH', 1],
      ],
    },
  ]),

  // Tabel 5: Ponek IGD & VK-Bersalin (Halaman 9-10)
  tabel5: buildItems('tabel5', [
    {
      laci: 'Laci 1 : Obat Life Saving',
      rows: [
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['DEXTROSE 40%', 'VIAL', 2],
        ['DIAZEPAM 5mg/mL INJEKSI', 'AMPUL', 2],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['FENOBARBITAL 50mg/mL INJEKSI', 'AMPUL', 2],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['MGSO4 40%', 'BUAH', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    {
      laci: 'Laci 2 : IV Line Set',
      rows: [
        ['ALKOHOL SWAB', 'BUAH', 5],
        ['EKG ELEKTRODA', 'BUAH', 6],
        ['HYPAFIX 50 CM', 'BUAH', 1],
        ['INFUS SET MAKRO', 'BUAH', 2],
        ['INFUS SET MIKRO', 'BUAH', 2],
        ['IV CATHETER NO.18', 'BUAH', 2],
        ['IV CATHETER NO.20', 'BUAH', 2],
        ['IV CATHETER NO.22', 'BUAH', 2],
        ['IV CATHETER NO.24', 'BUAH', 2],
        ['IV CATHETER NO.26', 'BUAH', 2],
        ['SYRINGE 1Cc', 'BUAH', 5],
        ['SYRINGE 3Cc', 'BUAH', 5],
        ['SYRINGE 5Cc', 'BUAH', 5],
        ['SYRINGE 10Cc', 'BUAH', 5],
        ['SYRINGE 20Cc', 'BUAH', 2],
        ['TRANSFUSI SET', 'BUAH', 2],
      ],
    },
    { laci: 'Laci 3 : Cairan Infus', rows: CAIRAN_LACI_3 },
    { laci: 'Laci 4 : Cairan Infus', rows: CAIRAN_LACI_4 },
    {
      laci: 'Laci 5 : Intubasi Set',
      rows: [
        ['ETT NO. 2', 'BUAH', 1],
        ['ETT NO. 2,5', 'BUAH', 1],
        ['ETT NO. 3', 'BUAH', 1],
        ['ETT NO. 3,5', 'BUAH', 1],
        ['ETT NO. 6', 'BUAH', 1],
        ['ETT NO. 6,5', 'BUAH', 1],
        ['ETT NO. 7', 'BUAH', 1],
        ['ETT NO. 7,5', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 00', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 1', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 3', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 4', 'BUAH', 1],
        ['LARINGEAL MASK AIRWAY', 'BUAH', 1],
        ['SARUNG TANGAN NON STERIL', 'PASANG', 20],
        ['SARUNG TANGAN NO. 7', 'BUAH', 1],
        ['SARUNG TANGAN NO. 7,5', 'BUAH', 1],
        ['STYLET NEO', 'BUAH', 1],
        ['STYLET DEWASA', 'BUAH', 1],
        ['SUCTION CATHETER NO. 6', 'BUAH', 1],
        ['SUCTION CATHETER NO. 8', 'BUAH', 1],
        ['SUCTION CATHETER NO. 10', 'BUAH', 1],
        ['SUCTION CATHETER NO. 12', 'BUAH', 1],
        ['SUCTION CATHETER NO. 14', 'BUAH', 1],
        ['MICROPORE', 'BUAH', 1],
      ],
    },
  ]),

  // Tabel 6: Tas Emergensi (Halaman 10-11)
  tabel6: buildItems('tabel6', [
    {
      laci: 'Obat-obatan',
      rows: [
        ['ALKOHOL SWAB', 'BUAH', 5],
        ['AMIODARONE 50mg/mL INJEKSI', 'AMPUL', 3],
        ['AQUABIDEST 20mL', 'VIAL', 1],
        ['DEXAMETHASONE 5mg/mL INJEKSI', 'AMPUL', 5],
        ['DEXTROSE 40%', 'BUAH', 2],
        ['DIAZEPAM 5mg/2,5mL ENEMA', 'PCS', 1],
        ['DIAZEPAM 5mg/mL INJEKSI', 'AMPUL', 2],
        ['EPINEPHRINE 1mg/mL INJEKSI', 'AMPUL', 10],
        ['LIDOCAIN 2% INJEKSI', 'AMPUL', 5],
        ['MIDAZOLAME 5mg/mL INJEKSI', 'AMPUL', 2],
        ['SALBUTAMOL 1mg/mL INJEKSI', 'AMPUL', 2],
        ['SULFAS ATROPIN 0,25mg/mL INJEKSI', 'AMPUL', 12],
      ],
    },
    {
      laci: 'Alat Kesehatan / BMHP',
      rows: [
        ['INFUS NaCL 0,9% 100 ML', 'BUAH', 1],
        ['INFUS NaCL 0,9% 500ML', 'BUAH', 1],
        ['RINGER LACTATE', 'BUAH', 1],
        ['INFUS D10%', 'BUAH', 1],
        ['INFUS GELATIN', 'BUAH', 1],
        ['INFUS HES', 'BUAH', 1],
        ['AMBU BAG ANAK', 'BUAH', 1],
        ['AMBU BAG DEWASA', 'BUAH', 1],
        ['ETT NO. 2', 'BUAH', 1],
        ['ETT NO. 2,5', 'BUAH', 1],
        ['ETT NO. 3', 'BUAH', 1],
        ['ETT NO. 3,5', 'BUAH', 1],
        ['ETT NO. 4', 'BUAH', 1],
        ['ETT NO. 4,5', 'BUAH', 1],
        ['ETT NO. 5', 'BUAH', 1],
        ['ETT NO. 5,5', 'BUAH', 1],
        ['ETT NO. 6', 'BUAH', 1],
        ['ETT NO. 6,5', 'BUAH', 1],
        ['ETT NO. 7', 'BUAH', 1],
        ['ETT NO. 7,5', 'BUAH', 1],
        ['FACE MASK ANAK', 'BUAH', 1],
        ['FACE MASK DEWASA', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 1', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 2', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 3', 'BUAH', 1],
        ['GUEDEL AIRWAYS NO. 4', 'BUAH', 1],
        ['LARINGOSCOPE', 'SET', 1],
        ['SARUNG TANGAN NON STERIL', 'PASANG', 20],
        ['SARUNG TANGAN NO. 7', 'BUAH', 1],
        ['SARUNG TANGAN NO. 7,5', 'BUAH', 1],
        ['STYLET ANAK', 'BUAH', 1],
        ['STYLET DEWASA', 'BUAH', 1],
        ['SUCTION CATHETER NO. 6', 'BUAH', 1],
        ['SUCTION CATHETER NO. 8', 'BUAH', 1],
        ['SUCTION CATHETER NO. 10', 'BUAH', 1],
        ['SUCTION CATHETER NO. 12', 'BUAH', 1],
        ['SUCTION CATHETER NO. 14', 'BUAH', 1],
        ['MICROPORE', 'BUAH', 1],
        ['PEN LIGHT', 'BUAH', 1],
        ['STETOSKOP', 'BUAH', 1],
      ],
    },
  ]),
};

function makeRoom(
  id: string,
  nama: string,
  templateId: TroleyRoom['templateId'],
  tabelLabel: string,
  tipe: 'troli' | 'tas' = 'troli'
): TroleyRoom {
  const tpl = TEMPLATES[templateId];
  return {
    id,
    nama,
    tipe,
    tabelLabel,
    templateId,
    laciList: tpl.laciList,
    items: tpl.items,
  };
}

// Urutan resmi sesuai BAB II Ruang Lingkup Panduan Pelayanan Troli Emergensi RSUD Bayu Asih 2025
export const TROLEY_ROOMS: TroleyRoom[] = [
  makeRoom('resusitasi_igd', 'Ruang Resusitasi IGD', 'tabel4', 'Tabel 4'),
  makeRoom('ponek_igd', 'Ruang Ponek IGD', 'tabel5', 'Tabel 5'),
  makeRoom('pemulihan_ibs', 'Ruang Pemulihan IBS', 'tabel4', 'Tabel 4'),
  makeRoom('nicu', 'Ruang NICU', 'tabel1', 'Tabel 1'),
  makeRoom('picu', 'Ruang PICU', 'tabel4', 'Tabel 4'),
  makeRoom('icu_1', 'Ruang ICU I', 'tabel3', 'Tabel 3'),
  makeRoom('icu_2', 'Ruang ICU II', 'tabel3', 'Tabel 3'),
  makeRoom('stroke_unit', 'Ruang Stroke Unit', 'tabel3', 'Tabel 3'),
  makeRoom('anggrek', 'Ruang Anggrek', 'tabel3', 'Tabel 3'),
  makeRoom('anyelir', 'Ruang Anyelir', 'tabel3', 'Tabel 3'),
  makeRoom('bougenville', 'Ruang Bougenville', 'tabel3', 'Tabel 3'),
  makeRoom('dahlia', 'Ruang Dahlia', 'tabel4', 'Tabel 4'),
  makeRoom('edelweis', 'Ruang Edelweis', 'tabel4', 'Tabel 4'),
  makeRoom('flamboyan', 'Ruang Flamboyan', 'tabel2', 'Tabel 2'),
  makeRoom('kemuning', 'Ruang Kemuning', 'tabel4', 'Tabel 4'),
  makeRoom('kenanga', 'Ruang Kenanga', 'tabel3', 'Tabel 3'),
  makeRoom('mahkota', 'Ruang Mahkota', 'tabel3', 'Tabel 3'),
  makeRoom('mawar', 'Ruang Mawar', 'tabel4', 'Tabel 4'),
  makeRoom('melati', 'Ruang Melati', 'tabel3', 'Tabel 3'),
  makeRoom('perinatologi', 'Ruang Perinatologi (Neonatal)', 'tabel1', 'Tabel 1'),
  makeRoom('teratai', 'Ruang Teratai', 'tabel4', 'Tabel 4'),
  makeRoom('vk_bersalin', 'Ruang VK (Flamboyan Bersalin)', 'tabel5', 'Tabel 5'),
  makeRoom('wingtransit', 'Ruang Wingtransit', 'tabel4', 'Tabel 4'),
  makeRoom('hemodialisa', 'Ruang Hemodialisa (HD)', 'tabel3', 'Tabel 3'),
  makeRoom('klinik_jantung', 'Ruang Klinik Jantung (Poli Jantung)', 'tabel4', 'Tabel 4'),
  makeRoom('klinik_thalasemia', 'Ruang Klinik Thalasemia', 'tabel4', 'Tabel 4'),
  makeRoom('radiologi', 'Ruang Radiologi', 'tabel4', 'Tabel 4'),
  makeRoom('tas_igd', 'Tas Emergensi IGD & Depo Farmasi IGD', 'tabel6', 'Tabel 6', 'tas'),
  makeRoom('tas_icu', 'Tas Emergensi ICU', 'tabel6', 'Tabel 6', 'tas'),
];
