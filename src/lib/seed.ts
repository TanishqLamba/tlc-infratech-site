import type { Material } from './types';

/**
 * Base catalogue. The owner can change prices and stock from the console;
 * those changes persist locally (or in Supabase when configured).
 * Prices are in INR per base unit and are always recalculated on checkout.
 */
export const SEED_MATERIALS: Material[] = [
  {
    id: 'mat-opc53',
    name: 'UltraTech OPC 53 Grade Cement — 50kg',
    brand: 'UltraTech',
    category: 'core',
    grade: 'IS 12269 : 2013 · OPC 53 Grade',
    description:
      'High early-strength ordinary Portland cement for RCC columns, slabs, beams and prestressed work. Fresh stock, rotation-controlled, stored on timber pallets at the TLC yard.',
    specs: [
      { label: 'Standard', value: 'IS 12269 : 2013' },
      { label: 'Grade', value: 'OPC 53' },
      { label: 'Net weight', value: '50 kg / bag' },
      { label: 'Setting time', value: 'Initial 30 min · Final 600 min' },
      { label: 'Compressive strength', value: '≥ 53 MPa at 28 days' },
      { label: 'Storage', value: 'Dry, palletised, FIFO rotation' },
    ],
    price: 410,
    base_unit: 'bag',
    units: [
      { key: 'bag', label: 'Bags', factor: 1 },
      { key: 'ton', label: 'Metric Tons', factor: 20 },
    ],
    stock: 4800,
    image: '/images/cement.jpg',
    min_qty: 10,
    positions: [
      { name: 'RCC slabs & beams', detail: 'M25 – M40 mixes' },
      { name: 'Columns & footings', detail: 'High early strength' },
      { name: 'Prestressed elements', detail: 'Plant-grade consistency' },
    ],
  },
  {
    id: 'mat-tmt12',
    name: 'TATA Tiscon TMT Rebars — 12mm Fe 550D',
    brand: 'TATA Tiscon',
    category: 'core',
    grade: 'IS 1786 : 2008 · Fe 550D',
    description:
      'Thermo-mechanically treated rebar with high ductility and earthquake resistance. Cut and bent on request at the yard. Mill test certificates issued with every dispatch.',
    specs: [
      { label: 'Standard', value: 'IS 1786 : 2008' },
      { label: 'Grade', value: 'Fe 550D' },
      { label: 'Diameter', value: '12 mm' },
      { label: 'Yield strength', value: '550 N/mm²' },
      { label: 'Elongation', value: '≥ 16%' },
      { label: 'Length', value: '12 m standard' },
    ],
    price: 64,
    base_unit: 'kg',
    units: [
      { key: 'kg', label: 'Kilograms', factor: 1 },
      { key: 'ton', label: 'Metric Tons', factor: 1000 },
    ],
    stock: 26000,
    image: '/images/tmt.jpg',
    min_qty: 50,
    positions: [
      { name: 'Columns & shear walls', detail: 'Fe 550D ductility' },
      { name: 'Slabs & beams', detail: 'Cut and bent to schedule' },
      { name: 'Foundations', detail: 'Ribbed bond strength' },
    ],
  },
  {
    id: 'mat-brick',
    name: 'First-Class Red Clay Bricks — Modular',
    brand: 'TLC Yard',
    category: 'core',
    grade: 'IS 1077 : 1992 · Class 10',
    description:
      'Table-moulded, kiln-fired bricks with sharp arrises and consistent colour. Crushed strength tested per lot. Delivered banded on pallets, breakage below 2%.',
    specs: [
      { label: 'Standard', value: 'IS 1077 : 1992' },
      { label: 'Class', value: 'Class 10' },
      { label: 'Size', value: '190 × 90 × 90 mm' },
      { label: 'Compressive strength', value: '≥ 10 N/mm²' },
      { label: 'Water absorption', value: '≤ 20%' },
      { label: 'Unit', value: 'Per piece' },
    ],
    price: 9,
    base_unit: 'piece',
    units: [
      { key: 'piece', label: 'Pieces', factor: 1 },
      { key: 'thousand', label: 'Thousands', factor: 1000 },
    ],
    stock: 120000,
    image: '/images/bricks.jpg',
    min_qty: 500,
    positions: [
      { name: 'Load-bearing walls', detail: 'Class 10 strength' },
      { name: 'Boundary & parapet', detail: 'Sharp modular edges' },
      { name: 'Feature masonry', detail: 'Uniform fired colour' },
    ],
  },
  {
    id: 'mat-sand',
    name: 'Yamuna River Sand — Screened, Zone II',
    brand: 'TLC Yard',
    category: 'core',
    grade: 'IS 383 : 2016 · Zone II',
    description:
      'Double-screened river sand for concrete and plaster. Silt kept under 3% by washing and screening. Measured on the yard weighbridge before loading.',
    specs: [
      { label: 'Standard', value: 'IS 383 : 2016' },
      { label: 'Grading zone', value: 'Zone II' },
      { label: 'Silt content', value: '< 3%' },
      { label: 'Bulk density', value: '≈ 1,600 kg/m³' },
      { label: 'Moisture', value: 'Air-dried, screened' },
      { label: 'Unit', value: 'Per cubic foot' },
    ],
    price: 58,
    base_unit: 'cft',
    units: [
      { key: 'cft', label: 'Cubic Feet', factor: 1 },
      { key: 'ton', label: 'Metric Tons', factor: 22 },
    ],
    stock: 9000,
    image: '/images/sand.jpg',
    min_qty: 100,
    positions: [
      { name: 'RCC concrete', detail: 'Zone II gradation' },
      { name: 'Plaster & mortar', detail: 'Silt below 3%' },
      { name: 'Floor bedding', detail: 'Screened, dry' },
    ],
  },
  {
    id: 'mat-aggregate',
    name: '20mm Crushed Stone Aggregate — IS 383',
    brand: 'TLC Yard',
    category: 'bulk',
    grade: 'IS 383 : 2016 · Graded',
    description:
      'Machine-crushed, washed 20mm aggregate for structural concrete. Cubical particles, controlled flakiness. Tipped and weighed at the yard before every dispatch.',
    specs: [
      { label: 'Standard', value: 'IS 383 : 2016' },
      { label: 'Nominal size', value: '20 mm' },
      { label: 'Flakiness index', value: '< 30%' },
      { label: 'Crushing value', value: '< 30%' },
      { label: 'Source', value: 'Washed quarry stone' },
      { label: 'Unit', value: 'Per cubic foot' },
    ],
    price: 52,
    base_unit: 'cft',
    units: [
      { key: 'cft', label: 'Cubic Feet', factor: 1 },
      { key: 'ton', label: 'Metric Tons', factor: 20 },
    ],
    stock: 12000,
    image: '/images/gravel.jpg',
    min_qty: 100,
    positions: [
      { name: 'Structural concrete', detail: 'M20 – M40' },
      { name: 'Plinth & footing', detail: 'Well-graded base' },
      { name: 'Road sub-base', detail: 'High crushing strength' },
    ],
  },
  {
    id: 'mat-aac',
    name: 'Autoclaved Aerated Concrete Blocks — 600×200×100',
    brand: 'TLC Yard',
    category: 'bulk',
    grade: 'IS 2185 Part 3 · Grade A',
    description:
      'Lightweight AAC blocks that cut dead load and speed up masonry. Precision dimensional tolerance for thin-bed mortar. Delivered palletised and shrink-wrapped.',
    specs: [
      { label: 'Standard', value: 'IS 2185 Part 3' },
      { label: 'Grade', value: 'A' },
      { label: 'Size', value: '600 × 200 × 100 mm' },
      { label: 'Density', value: '550 – 650 kg/m³' },
      { label: 'Compressive strength', value: '≥ 3.5 N/mm²' },
      { label: 'Thermal conductivity', value: '0.16 W/m·K' },
    ],
    price: 72,
    base_unit: 'piece',
    units: [
      { key: 'piece', label: 'Pieces', factor: 1 },
      { key: 'pallet', label: 'Pallets (50)', factor: 50 },
    ],
    stock: 6400,
    image: '/images/aac.jpg',
    min_qty: 50,
    positions: [
      { name: 'External infill walls', detail: 'Low dead load' },
      { name: 'High-rise partitions', detail: '0.16 W/m·K' },
      { name: 'Cold storage', detail: 'Insulating core' },
    ],
  },
  {
    id: 'mat-tile',
    name: 'Vitrified Floor Tiles — 600×600 Matt',
    brand: 'TLC Select',
    category: 'bulk',
    grade: 'IS 15622 : 2006 · Group BIa',
    description:
      'Double-charged vitrified tiles with a matt finish and rectified edges. Low water absorption, high abrasion resistance. Batch-matched slabs for one continuous floor.',
    specs: [
      { label: 'Standard', value: 'IS 15622 : 2006' },
      { label: 'Classification', value: 'Group BIa' },
      { label: 'Size', value: '600 × 600 mm' },
      { label: 'Water absorption', value: '≤ 0.5%' },
      { label: 'Abrasion', value: 'Class 4 · PEI IV' },
      { label: 'Finish', value: 'Matt · rectified' },
    ],
    price: 85,
    base_unit: 'sqft',
    units: [
      { key: 'sqft', label: 'Sq. Feet', factor: 1 },
      { key: 'box', label: 'Boxes (16 sq ft)', factor: 16 },
    ],
    stock: 22000,
    image: '/images/tiles.jpg',
    min_qty: 50,
    positions: [
      { name: 'Living & lobby floors', detail: 'Matt anti-glare' },
      { name: 'Commercial flooring', detail: 'PEI IV abrasion' },
      { name: 'Kitchen & dining', detail: '≤ 0.5% absorption' },
    ],
  },
];

export const OWNER_EMAIL = 'tanishqlamba16@gmail.com';
export const OWNER_NAME = 'Tanishq Lamba';
export const OWNER_PROFILE = {
  id: 'owner-tanishq',
  email: OWNER_EMAIL,
  name: OWNER_NAME,
  phone: '+91 7495014798',
  role: 'owner' as const,
  created_at: '2016-01-01T00:00:00.000Z',
};

export const STORE = {
  phone: '+91 7495014798',
  phoneHref: 'tel:+917495014798',
  email: 'site@tlcinfratech.in',
  hours: 'Mon–Sat, 7am to 8pm',
};
