import type { Feature, FeatureCollection, LineString } from 'geojson';
import type { SarVehicleProfile } from '../types/tactical';

export type OsmHighwayClass =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'residential'
  | 'track';

export interface OsmRoadNode {
  id: string;
  name: string;
  coordinates: [number, number]; // [lng, lat]
}

export interface OsmRoadSegment {
  id: string;
  name: string;
  from: string;
  to: string;
  highway: OsmHighwayClass;
  maxSpeedKmh: number;
  coordinates: [number, number][];
}

/**
 * Simpul jaringan jalan OpenStreetMap di lingkar Gunung Merapi
 * (Boyolali, Magelang, Sleman, Klaten) untuk operasi evakuasi offline-first.
 */
export const MERAPI_OSM_NODES: OsmRoadNode[] = [
  // Sektor Barat Laut & Utara (Klakah - Jrakah - Selo)
  { id: 'n-ketep', name: 'Simpang Ketep Pass', coordinates: [110.3775, -7.4825] },
  { id: 'n-tlogolele', name: 'Simpang Tlogolele', coordinates: [110.3945, -7.4895] },
  { id: 'n-klakah', name: 'Dusun Klakah', coordinates: [110.4095, -7.5015] },
  { id: 'n-klakah-atas', name: 'Simpang Raya Klakah', coordinates: [110.4115, -7.4848] },
  { id: 'n-kali-apu-ford', name: 'Perlintasan Lembah Kali Apu', coordinates: [110.4225, -7.4985] },
  { id: 'n-jrakah-raya', name: 'Simpang Raya Jrakah (Merbabu)', coordinates: [110.4295, -7.4825] },
  { id: 'n-jrakah', name: 'Dusun Jrakah', coordinates: [110.4328, -7.4932] },
  { id: 'n-samiran', name: 'Simpang Samiran Selo', coordinates: [110.4465, -7.4842] },
  { id: 'n-selo-posko', name: 'Posko Utama Desa Selo', coordinates: [110.4585, -7.4885] },
  { id: 'n-selo-km4', name: 'Jalur Lereng Selo KM 4', coordinates: [110.4485, -7.5185] },
  { id: 'n-jembatan-apu-timur', name: 'Jembatan Lereng Timur', coordinates: [110.4665, -7.5335] },

  // Sektor Timur Laut & Timur (Selo - Cepogo - Musuk - TEA Boyolali)
  { id: 'n-tarubatang', name: 'Jalur Lereng Merbabu Tarubatang', coordinates: [110.4715, -7.4725] },
  { id: 'n-sumbung', name: 'Simpang Sumbung Cepogo', coordinates: [110.5085, -7.4825] },
  { id: 'n-lencoh', name: 'Tikungan Tebing Lencoh', coordinates: [110.4785, -7.4955] },
  { id: 'n-pantaran', name: 'Koridor Pantaran Selo-Cepogo', coordinates: [110.4945, -7.5145] },
  { id: 'n-tumang', name: 'Simpang Tumang Cepogo', coordinates: [110.5045, -7.5045] },
  { id: 'n-tea-boyolali', name: 'TEA Boyolali (Cepogo)', coordinates: [110.5172, -7.5175] },
  { id: 'n-musuk', name: 'Simpang Musuk Boyolali', coordinates: [110.5195, -7.5545] },
  { id: 'n-kemalang', name: 'Simpang Kemalang Klaten', coordinates: [110.5065, -7.5965] },

  // Sektor Barat (Sawangan - Dukun - Srumbung - Tempel)
  { id: 'n-sawangan', name: 'Simpang Sawangan Magelang', coordinates: [110.3625, -7.5165] },
  { id: 'n-sengi', name: 'Koridor Sengi - Dukun', coordinates: [110.3655, -7.5435] },
  { id: 'n-dukun', name: 'Simpang Dukun Magelang', coordinates: [110.3585, -7.5685] },
  { id: 'n-srumbung', name: 'Simpang Srumbung', coordinates: [110.3685, -7.5985] },
  { id: 'n-tempel-barat', name: 'Koridor penghubung Turi-Srumbung', coordinates: [110.3865, -7.6245] },

  // Sektor Selatan (Turgo - Kaliurang - Turi - Pakem - Cangkringan)
  { id: 'n-turgo', name: 'Dusun Turgo', coordinates: [110.4225, -7.5895] },
  { id: 'n-turgo-barat', name: 'Simpang Barat Turgo (Turi)', coordinates: [110.3985, -7.5935] },
  { id: 'n-kaliurang', name: 'Simpang Kaliurang', coordinates: [110.4315, -7.5985] },
  { id: 'n-turi', name: 'Simpang Turi Sleman', coordinates: [110.3965, -7.6265] },
  { id: 'n-purwobinangun', name: 'Koridor Purwobinangun', coordinates: [110.4135, -7.6275] },
  { id: 'n-hargobinangun', name: 'Jl. Kaliurang Hargobinangun', coordinates: [110.4265, -7.6295] },
  { id: 'n-pakem', name: 'Posko Evakuasi Pakem', coordinates: [110.4198, -7.6612] },
  { id: 'n-cangkringan', name: 'Simpang Cangkringan', coordinates: [110.4645, -7.6415] },
];

/**
 * Ruas jaringan jalan OpenStreetMap sekitar Gunung Merapi dengan klasifikasi highway
 * dan geometri kurva jalan nyata.
 */
export const MERAPI_OSM_SEGMENTS: OsmRoadSegment[] = [
  // === KORIDOR PROVINSI UTARA (MAGELANG - SELO - BOYOLALI) ===
  {
    id: 'seg-ketep-tlogolele',
    name: 'Jl. Raya Ketep – Selo',
    from: 'n-ketep',
    to: 'n-tlogolele',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.3775, -7.4825],
      [110.3862, -7.4852],
      [110.3945, -7.4895],
    ],
  },
  {
    id: 'seg-ketep-klakah-atas',
    name: 'Jl. Provinsi Magelang – Boyolali',
    from: 'n-ketep',
    to: 'n-klakah-atas',
    highway: 'primary',
    maxSpeedKmh: 45,
    coordinates: [
      [110.3775, -7.4825],
      [110.3948, -7.4812],
      [110.4115, -7.4848],
    ],
  },
  {
    id: 'seg-tlogolele-klakah',
    name: 'Jl. Evakuasi Tlogolele – Klakah',
    from: 'n-tlogolele',
    to: 'n-klakah',
    highway: 'tertiary',
    maxSpeedKmh: 36,
    coordinates: [
      [110.3945, -7.4895],
      [110.4018, -7.4956],
      [110.4095, -7.5015],
    ],
  },
  {
    id: 'seg-klakah-ke-raya',
    name: 'Jl. Poros Evakuasi Dusun Klakah',
    from: 'n-klakah',
    to: 'n-klakah-atas',
    highway: 'tertiary',
    maxSpeedKmh: 36,
    coordinates: [
      [110.4095, -7.5015],
      [110.4082, -7.4938],
      [110.4115, -7.4848],
    ],
  },
  {
    id: 'seg-klakah-atas-jrakah-raya',
    name: 'Jl. Raya Magelang – Boyolali (Sektor Utara)',
    from: 'n-klakah-atas',
    to: 'n-jrakah-raya',
    highway: 'primary',
    maxSpeedKmh: 45,
    coordinates: [
      [110.4115, -7.4848],
      [110.4198, -7.4816],
      [110.4295, -7.4825],
    ],
  },
  {
    id: 'seg-klakah-lembah-apu',
    name: 'Jalan Penghubung Lembah Klakah – Apu',
    from: 'n-klakah',
    to: 'n-kali-apu-ford',
    highway: 'residential',
    maxSpeedKmh: 28,
    coordinates: [
      [110.4095, -7.5015],
      [110.4162, -7.5008],
      [110.4225, -7.4985],
    ],
  },
  {
    id: 'seg-lembah-apu-jrakah',
    name: 'Jalan Sabo Kali Apu – Jrakah',
    from: 'n-kali-apu-ford',
    to: 'n-jrakah',
    highway: 'residential',
    maxSpeedKmh: 28,
    coordinates: [
      [110.4225, -7.4985],
      [110.4278, -7.4962],
      [110.4328, -7.4932],
    ],
  },
  {
    id: 'seg-jrakah-ke-raya',
    name: 'Jl. Evakuasi Dusun Jrakah',
    from: 'n-jrakah',
    to: 'n-jrakah-raya',
    highway: 'tertiary',
    maxSpeedKmh: 35,
    coordinates: [
      [110.4328, -7.4932],
      [110.4312, -7.4878],
      [110.4295, -7.4825],
    ],
  },
  {
    id: 'seg-jrakah-samiran-bawah',
    name: 'Jl. Desa Jrakah – Samiran',
    from: 'n-jrakah',
    to: 'n-samiran',
    highway: 'tertiary',
    maxSpeedKmh: 34,
    coordinates: [
      [110.4328, -7.4932],
      [110.4398, -7.4888],
      [110.4465, -7.4842],
    ],
  },
  {
    id: 'seg-jrakah-raya-samiran',
    name: 'Jl. Raya Magelang – Boyolali (Samiran)',
    from: 'n-jrakah-raya',
    to: 'n-samiran',
    highway: 'primary',
    maxSpeedKmh: 46,
    coordinates: [
      [110.4295, -7.4825],
      [110.4382, -7.4828],
      [110.4465, -7.4842],
    ],
  },
  {
    id: 'seg-samiran-selo',
    name: 'Jl. Raya Selo (Posko Utama)',
    from: 'n-samiran',
    to: 'n-selo-posko',
    highway: 'primary',
    maxSpeedKmh: 45,
    coordinates: [
      [110.4465, -7.4842],
      [110.4526, -7.4864],
      [110.4585, -7.4885],
    ],
  },

  // === JALUR LERENG DALAM (TERDAMPAK KRB III / LONGSOR KM 4 SELO) ===
  {
    id: 'seg-selo-km4',
    name: 'Jl. Lereng Merapi Selo KM 4',
    from: 'n-selo-posko',
    to: 'n-selo-km4',
    highway: 'residential',
    maxSpeedKmh: 26,
    coordinates: [
      [110.4585, -7.4885],
      [110.4535, -7.5035],
      [110.4485, -7.5185],
    ],
  },
  {
    id: 'seg-km4-jembatan-timur',
    name: 'Jalur Sabo Lereng Timur',
    from: 'n-selo-km4',
    to: 'n-jembatan-apu-timur',
    highway: 'track',
    maxSpeedKmh: 22,
    coordinates: [
      [110.4485, -7.5185],
      [110.4575, -7.5265],
      [110.4665, -7.5335],
    ],
  },

  // === KORIDOR TIMUR LAUT (SELO -> TEA BOYOLALI / CEPOGO) ===
  // Opsi 1: Jalan Provinsi Tebing Lencoh (melintasi Zona Rawan Longsor Tebing Selo-Cepogo)
  {
    id: 'seg-selo-lencoh',
    name: 'Jl. Provinsi Selo – Cepogo (Tebing Lencoh)',
    from: 'n-selo-posko',
    to: 'n-lencoh',
    highway: 'primary',
    maxSpeedKmh: 38,
    coordinates: [
      [110.4585, -7.4885],
      [110.4688, -7.4918],
      [110.4785, -7.4955],
    ],
  },
  {
    id: 'seg-lencoh-tumang',
    name: 'Jl. Raya Selo – Cepogo (Tikungan Irung Petruk)',
    from: 'n-lencoh',
    to: 'n-tumang',
    highway: 'primary',
    maxSpeedKmh: 38,
    coordinates: [
      [110.4785, -7.4955],
      [110.4915, -7.4998],
      [110.5045, -7.5045],
    ],
  },
  {
    id: 'seg-tumang-tea',
    name: 'Jl. Raya Cepogo – Boyolali',
    from: 'n-tumang',
    to: 'n-tea-boyolali',
    highway: 'primary',
    maxSpeedKmh: 48,
    coordinates: [
      [110.5045, -7.5045],
      [110.5115, -7.5112],
      [110.5172, -7.5175],
    ],
  },
  // Opsi 2: Koridor Aman Lingkar Utara Merbabu (bebas Zona Rawan Longsor Tebing Selo-Cepogo!)
  {
    id: 'seg-samiran-tarubatang',
    name: 'Jl. Lingkar Evakuasi Merbabu (Samiran – Tarubatang)',
    from: 'n-samiran',
    to: 'n-tarubatang',
    highway: 'secondary',
    maxSpeedKmh: 38,
    coordinates: [
      [110.4465, -7.4842],
      [110.4582, -7.4765],
      [110.4715, -7.4725],
    ],
  },
  {
    id: 'seg-selo-tarubatang',
    name: 'Jl. Penghubung Posko Selo – Tarubatang',
    from: 'n-selo-posko',
    to: 'n-tarubatang',
    highway: 'secondary',
    maxSpeedKmh: 36,
    coordinates: [
      [110.4585, -7.4885],
      [110.4642, -7.4795],
      [110.4715, -7.4725],
    ],
  },
  {
    id: 'seg-tarubatang-sumbung',
    name: 'Jl. Evakuasi Lereng Merbabu – Sumbung',
    from: 'n-tarubatang',
    to: 'n-sumbung',
    highway: 'secondary',
    maxSpeedKmh: 40,
    coordinates: [
      [110.4715, -7.4725],
      [110.4905, -7.4742],
      [110.5085, -7.4825],
    ],
  },
  {
    id: 'seg-sumbung-tumang',
    name: 'Jl. Sumbung – Cepogo',
    from: 'n-sumbung',
    to: 'n-tumang',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.5085, -7.4825],
      [110.5078, -7.4938],
      [110.5045, -7.5045],
    ],
  },
  {
    id: 'seg-sumbung-tea',
    name: 'Jl. Lingkar Timur Cepogo (Akses TEA)',
    from: 'n-sumbung',
    to: 'n-tea-boyolali',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.5085, -7.4825],
      [110.5158, -7.4995],
      [110.5172, -7.5175],
    ],
  },
  // Opsi 3: Jalur Taktis 4x4 / Trail Pantaran (hanya untuk 4x4 & Trail SAR)
  {
    id: 'seg-selo-pantaran-track',
    name: 'Jalur Taktis 4x4 Perkebunan Pantaran',
    from: 'n-selo-posko',
    to: 'n-pantaran',
    highway: 'track',
    maxSpeedKmh: 28,
    coordinates: [
      [110.4585, -7.4885],
      [110.4648, -7.5048],
      [110.4795, -7.5142],
      [110.4945, -7.5145],
    ],
  },
  {
    id: 'seg-pantaran-tea',
    name: 'Jl. Pantaran – TEA Cepogo',
    from: 'n-pantaran',
    to: 'n-tea-boyolali',
    highway: 'tertiary',
    maxSpeedKmh: 36,
    coordinates: [
      [110.4945, -7.5145],
      [110.5062, -7.5165],
      [110.5172, -7.5175],
    ],
  },

  // === KORIDOR LINGKAR BARAT (KETEP - SAWANGAN - DUKUN - SRUMBUNG - TURI) ===
  {
    id: 'seg-ketep-sawangan',
    name: 'Jl. Ketep – Sawangan',
    from: 'n-ketep',
    to: 'n-sawangan',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.3775, -7.4825],
      [110.3692, -7.4988],
      [110.3625, -7.5165],
    ],
  },
  {
    id: 'seg-tlogolele-sawangan',
    name: 'Jl. Evakuasi Tlogolele – Sawangan',
    from: 'n-tlogolele',
    to: 'n-sawangan',
    highway: 'tertiary',
    maxSpeedKmh: 38,
    coordinates: [
      [110.3945, -7.4895],
      [110.3778, -7.5025],
      [110.3625, -7.5165],
    ],
  },
  {
    id: 'seg-sawangan-sengi',
    name: 'Jl. Sawangan – Sengi',
    from: 'n-sawangan',
    to: 'n-sengi',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.3625, -7.5165],
      [110.3642, -7.5298],
      [110.3655, -7.5435],
    ],
  },
  {
    id: 'seg-sengi-dukun',
    name: 'Jl. Raya Sengi – Dukun',
    from: 'n-sengi',
    to: 'n-dukun',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.3655, -7.5435],
      [110.3618, -7.5562],
      [110.3585, -7.5685],
    ],
  },
  {
    id: 'seg-dukun-srumbung',
    name: 'Jl. Dukun – Srumbung',
    from: 'n-dukun',
    to: 'n-srumbung',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.3585, -7.5685],
      [110.3632, -7.5835],
      [110.3685, -7.5985],
    ],
  },
  {
    id: 'seg-srumbung-tempel',
    name: 'Jl. Penghubung Srumbung – Turi',
    from: 'n-srumbung',
    to: 'n-tempel-barat',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.3685, -7.5985],
      [110.3775, -7.6125],
      [110.3865, -7.6245],
    ],
  },
  {
    id: 'seg-tempel-turi',
    name: 'Jl. Raya Turi – Tempel',
    from: 'n-tempel-barat',
    to: 'n-turi',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.3865, -7.6245],
      [110.3915, -7.6258],
      [110.3965, -7.6265],
    ],
  },

  // === KORIDOR SELATAN (TURGO - KALIURANG - TURI - PAKEM - CANGKRINGAN) ===
  // Jalur Barat Turgo (menghindari Alur Lahar Kali Boyong & Zona Gerakan Tanah Turgo)
  {
    id: 'seg-turgo-barat',
    name: 'Jl. Evakuasi Barat Turgo – Girikerto',
    from: 'n-turgo',
    to: 'n-turgo-barat',
    highway: 'tertiary',
    maxSpeedKmh: 35,
    coordinates: [
      [110.4225, -7.5895],
      [110.4112, -7.5835],
      [110.3985, -7.5935],
    ],
  },
  {
    id: 'seg-turgo-barat-turi',
    name: 'Jl. Girikerto – Turi (Koridor Aman Barat)',
    from: 'n-turgo-barat',
    to: 'n-turi',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.3985, -7.5935],
      [110.3968, -7.6095],
      [110.3965, -7.6265],
    ],
  },
  {
    id: 'seg-turgo-purwobinangun',
    name: 'Jl. Turgo – Purwobinangun',
    from: 'n-turgo',
    to: 'n-purwobinangun',
    highway: 'tertiary',
    maxSpeedKmh: 34,
    coordinates: [
      [110.4225, -7.5895],
      [110.4185, -7.6085],
      [110.4135, -7.6275],
    ],
  },
  // Jalur melintasi Jembatan Kali Boyong menuju Kaliurang (terpotong Alur Lahar Kali Boyong!)
  {
    id: 'seg-turgo-kaliurang',
    name: 'Jl. Lembah Kali Boyong (Turgo – Kaliurang)',
    from: 'n-turgo',
    to: 'n-kaliurang',
    highway: 'residential',
    maxSpeedKmh: 28,
    coordinates: [
      [110.4225, -7.5895],
      [110.4275, -7.5942],
      [110.4315, -7.5985],
    ],
  },
  {
    id: 'seg-kaliurang-hargobinangun',
    name: 'Jl. Kaliurang Atas',
    from: 'n-kaliurang',
    to: 'n-hargobinangun',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.4315, -7.5985],
      [110.4292, -7.6145],
      [110.4265, -7.6295],
    ],
  },
  {
    id: 'seg-turi-purwobinangun',
    name: 'Jl. Turi – Pakem',
    from: 'n-turi',
    to: 'n-purwobinangun',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.3965, -7.6265],
      [110.4052, -7.6272],
      [110.4135, -7.6275],
    ],
  },
  {
    id: 'seg-turi-pakem-langsung',
    name: 'Jl. Raya Turi – Posko Pakem',
    from: 'n-turi',
    to: 'n-pakem',
    highway: 'primary',
    maxSpeedKmh: 48,
    coordinates: [
      [110.3965, -7.6265],
      [110.4045, -7.6455],
      [110.4198, -7.6612],
    ],
  },
  {
    id: 'seg-purwobinangun-pakem',
    name: 'Jl. Purwobinangun – Pakem',
    from: 'n-purwobinangun',
    to: 'n-pakem',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.4135, -7.6275],
      [110.4165, -7.6448],
      [110.4198, -7.6612],
    ],
  },
  {
    id: 'seg-hargobinangun-pakem',
    name: 'Jl. Kaliurang KM 17 – Pakem',
    from: 'n-hargobinangun',
    to: 'n-pakem',
    highway: 'primary',
    maxSpeedKmh: 48,
    coordinates: [
      [110.4265, -7.6295],
      [110.4232, -7.6462],
      [110.4198, -7.6612],
    ],
  },
  // Jalur Taktis Trail Turi - Pakem
  {
    id: 'seg-turgo-barat-trail',
    name: 'Jalur Taktis Trail SAR Kebun Salak Turi',
    from: 'n-turgo-barat',
    to: 'n-purwobinangun',
    highway: 'track',
    maxSpeedKmh: 30,
    coordinates: [
      [110.3985, -7.5935],
      [110.4042, -7.6115],
      [110.4135, -7.6275],
    ],
  },

  // === KORIDOR LINGKAR TIMUR (PAKEM - CANGKRINGAN - KEMALANG - MUSUK - TEA BOYOLALI) ===
  {
    id: 'seg-pakem-cangkringan',
    name: 'Jl. Raya Pakem – Cangkringan',
    from: 'n-pakem',
    to: 'n-cangkringan',
    highway: 'secondary',
    maxSpeedKmh: 46,
    coordinates: [
      [110.4198, -7.6612],
      [110.4425, -7.6525],
      [110.4645, -7.6415],
    ],
  },
  {
    id: 'seg-cangkringan-kemalang',
    name: 'Jl. Lingkar Timur Cangkringan – Kemalang',
    from: 'n-cangkringan',
    to: 'n-kemalang',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.4645, -7.6415],
      [110.4885, -7.6215],
      [110.5065, -7.5965],
    ],
  },
  {
    id: 'seg-kemalang-musuk',
    name: 'Jl. Kemalang – Musuk Boyolali',
    from: 'n-kemalang',
    to: 'n-musuk',
    highway: 'secondary',
    maxSpeedKmh: 42,
    coordinates: [
      [110.5065, -7.5965],
      [110.5155, -7.5755],
      [110.5195, -7.5545],
    ],
  },
  {
    id: 'seg-musuk-tea',
    name: 'Jl. Musuk – Cepogo (TEA Boyolali)',
    from: 'n-musuk',
    to: 'n-tea-boyolali',
    highway: 'secondary',
    maxSpeedKmh: 44,
    coordinates: [
      [110.5195, -7.5545],
      [110.5188, -7.5355],
      [110.5172, -7.5175],
    ],
  },
];

/**
 * Mengecek apakah kelas jalan OSM diizinkan untuk profil kendaraan regu SAR.
 */
export function isHighwayAllowedForProfile(
  highway: OsmHighwayClass,
  profile: SarVehicleProfile
): boolean {
  switch (profile) {
    case 'evac_truck':
      // Truk Evakuasi & Ambulans hanya boleh melewati jalan aspal memadai (bukan track/jalan sempit kampung)
      return highway === 'primary' || highway === 'secondary' || highway === 'tertiary';
    case 'tactical_4x4':
      // Unit Taktis 4x4 SAR bisa melewati semua jalan termasuk track perkebunan
      return true;
    case 'recon_trail':
      // Motor Trail / Recon Jalan Kaki SAR bisa melewati seluruh koridor & jalan setapak
      return true;
  }
}

/**
 * Faktor kecepatan efektif berdasarkan profil kendaraan SAR dan kelas jalan OSM.
 */
export function getEffectiveSpeedKmh(
  segment: OsmRoadSegment,
  profile: SarVehicleProfile
): number {
  if (profile === 'evac_truck') {
    return Math.min(segment.maxSpeedKmh, 38);
  }
  if (profile === 'recon_trail') {
    return segment.highway === 'track'
      ? Math.max(segment.maxSpeedKmh, 32)
      : Math.min(segment.maxSpeedKmh + 4, 48);
  }
  return segment.maxSpeedKmh;
}

/**
 * Mengonversi seluruh graf jaringan jalan OSM menjadi FeatureCollection GeoJSON
 * untuk divisualisasikan sebagai overlay jaringan jalan taktis di MapLibre + OpenFreeMap.
 */
export function getMerapiOsmRoadGeoJson(): FeatureCollection<LineString> {
  const features: Feature<LineString>[] = MERAPI_OSM_SEGMENTS.map((seg) => ({
    type: 'Feature',
    properties: {
      id: seg.id,
      name: seg.name,
      highway: seg.highway,
      maxSpeedKmh: seg.maxSpeedKmh,
    },
    geometry: {
      type: 'LineString',
      coordinates: seg.coordinates,
    },
  }));

  return {
    type: 'FeatureCollection',
    features,
  };
}
