import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data.json');

const DEFAULT_DATA = {
  settings: {
    storeName: 'AlphaTails',
    tagline: 'Pet Care, Grooming & Essentials',
    phone: '+91 98765 43210',
    email: 'hello@alphatails.in',
    address: 'AlphaTails Pet Studio, Main Road, Bengaluru',
    adminPin: process.env.ADMIN_PIN || '1234',
  },
  categories: [
    { id: 'bathing', name: 'Bathing', order: 1, description: 'Refreshing & medicated bath care for every coat' },
    { id: 'nails-sanitary', name: 'Nails & Sanitary Cuts', order: 2, description: 'Hygiene, paw care & quick trims' },
    { id: 'grooming', name: 'Grooming', order: 3, description: 'Full styling, breed cuts & anesthesia-assisted care' },
  ],
  services: [
    // Category 1: Bathing
    {
      id: 'bathing-drying',
      categoryId: 'bathing',
      name: 'Bathing & Drying',
      description: 'Gentle cleansing bath, blow-dry, and coat brush-out.',
      pricingType: 'sized',
      prices: {
        'Small (>10 kg)': 499,
        'Medium (10-20 kg)': 599,
        'Large (20-40 kg)': 699,
        'Extra Large (>40 kg)': 799,
      },
      durationMinutes: 45,
      active: true,
    },
    {
      id: 'premium-medicated-bathing',
      categoryId: 'bathing',
      name: 'Premium / Medicated Bathing',
      description: 'Therapeutic tick/flea or sensitive-skin medicated bath with conditioning & drying.',
      pricingType: 'sized',
      prices: {
        'Small (>10 kg)': 699,
        'Medium (10-20 kg)': 799,
        'Large (20-40 kg)': 899,
        'Extra Large (>40 kg)': 999,
      },
      durationMinutes: 60,
      active: true,
    },

    // Category 2: Nails & Sanitary cuts
    {
      id: 'nails-cutting-filing',
      categoryId: 'nails-sanitary',
      name: 'Nails Cutting & Filing',
      description: 'Safe nail trim and smooth filing for comfortable paws.',
      pricingType: 'flat',
      prices: { Standard: 300 },
      durationMinutes: 20,
      active: true,
    },
    {
      id: 'ear-cleaning',
      categoryId: 'nails-sanitary',
      name: 'Ear Cleaning',
      description: 'Gentle ear canal wipe and hygiene check.',
      pricingType: 'flat',
      prices: { Standard: 200 },
      durationMinutes: 15,
      active: true,
    },
    {
      id: 'sanitary-cut',
      categoryId: 'nails-sanitary',
      name: 'Sanitary Cut',
      description: 'Clean hygienic trim around sensitive areas.',
      pricingType: 'flat',
      prices: { Standard: 300 },
      durationMinutes: 25,
      active: true,
    },
    {
      id: 'sanitary-face-cut',
      categoryId: 'nails-sanitary',
      name: 'Sanitary Cut + Face Cut',
      description: 'Hygienic sanitary trim paired with a neat facial & eye-corner tidy.',
      pricingType: 'flat',
      prices: { Standard: 500 },
      durationMinutes: 35,
      active: true,
    },

    // Category 3: Grooming (Medium = Small + 200, Large = Small + 300)
    {
      id: 'zero-grooming-bathing',
      categoryId: 'grooming',
      name: 'Zero Grooming + Bathing',
      description: 'Close full-body shave-down with soothing bath & blow-dry.',
      pricingType: 'sized',
      prices: { Small: 2000, Medium: 2200, Large: 2300 },
      durationMinutes: 90,
      active: true,
    },
    {
      id: 'plain-grooming',
      categoryId: 'grooming',
      name: 'Plain Grooming (Without Bath)',
      description: 'Full coat trim and styling without bathing.',
      pricingType: 'sized',
      prices: { Small: 1500, Medium: 1700, Large: 1800 },
      durationMinutes: 60,
      active: true,
    },
    {
      id: 'premium-cut-bathing',
      categoryId: 'grooming',
      name: 'Premium Cut + Bathing',
      description: 'Signature breed-standard styling with luxury bath, nails & ear care.',
      pricingType: 'sized',
      prices: { Small: 2499, Medium: 2699, Large: 2799 },
      durationMinutes: 120,
      active: true,
    },
    {
      id: 'puppy-cut-bathing',
      categoryId: 'grooming',
      name: 'Puppy Cut + Bathing (4mm)',
      description: 'Even 4mm plush trim all over with gentle bath & blow-dry.',
      pricingType: 'sized',
      prices: { Small: 2199, Medium: 2399, Large: 2499 },
      durationMinutes: 90,
      active: true,
    },
    {
      id: 'summer-cut-bathing',
      categoryId: 'grooming',
      name: 'Summer Cut + Bathing',
      description: 'Cool lightweight trim for warm weather with refreshing bath.',
      pricingType: 'sized',
      prices: { Small: 1999, Medium: 2199, Large: 2299 },
      durationMinutes: 90,
      active: true,
    },
    {
      id: 'teddy-bear-cut-bathing',
      categoryId: 'grooming',
      name: 'Teddy Bear Cut + Bathing',
      description: 'Rounded fluffy teddy-bear styling with full bath & conditioning.',
      pricingType: 'sized',
      prices: { Small: 2500, Medium: 2700, Large: 2800 },
      durationMinutes: 120,
      active: true,
    },
    {
      id: 'anesthesia-grooming',
      categoryId: 'grooming',
      name: 'Anesthesia + Grooming',
      description: 'Vet-supervised sedation grooming for anxious or heavily matted pets.',
      pricingType: 'sized',
      prices: { Small: 2499, Medium: 2799, Large: 2999 },
      durationMinutes: 150,
      active: true,
    },
  ],
  schedule: {
    timeSlots: ['09:30 AM', '11:00 AM', '12:30 PM', '02:30 PM', '04:00 PM', '05:30 PM'],
    blockedDates: [],
    blockedSlots: {},
  },
  products: [
    {
      id: 'prod-1',
      sku: 'AT-SHM-01',
      name: 'Oatmeal & Aloe Soothing Shampoo (500ml)',
      category: 'Bath & Care',
      price: 499,
      stock: 24,
      description: 'pH-balanced gentle formula for sensitive skin and shiny coats.',
      badge: 'Bestseller',
      active: true,
    },
    {
      id: 'prod-2',
      sku: 'AT-FOD-02',
      name: 'AlphaTails Grain-Free Adult Dog Kibble (3kg)',
      category: 'Nutrition',
      price: 1299,
      stock: 18,
      description: 'High-protein chicken & sweet potato recipe with omega fatty acids.',
      badge: 'Popular',
      active: true,
    },
    {
      id: 'prod-3',
      sku: 'AT-GRM-03',
      name: 'Self-Cleaning Slicker Brush',
      category: 'Grooming Tools',
      price: 399,
      stock: 30,
      description: 'Removes loose undercoat and tangles without scratching skin.',
      badge: '',
      active: true,
    },
    {
      id: 'prod-4',
      sku: 'AT-TOY-04',
      name: 'Natural Rubber Dental Chew Bone',
      category: 'Toys',
      price: 349,
      stock: 35,
      description: 'Durable non-toxic chew toy that helps clean teeth and gums.',
      badge: '',
      active: true,
    },
    {
      id: 'prod-5',
      sku: 'AT-ACC-05',
      name: 'Reflective Padded Dog Harness (Medium)',
      category: 'Accessories',
      price: 799,
      stock: 14,
      description: 'Breathable mesh chest harness with night-reflective stitching.',
      badge: 'New',
      active: true,
    },
    {
      id: 'prod-6',
      sku: 'AT-TRT-06',
      name: 'Freeze-Dried Salmon Training Treats (150g)',
      category: 'Treats',
      price: 449,
      stock: 28,
      description: 'Single-ingredient high-reward bites for training & grooming.',
      badge: '',
      active: true,
    },
  ],
  orders: [],
  bookings: [],
  messages: [],
};

let writeQueue = Promise.resolve();

export async function readDB() {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') {
      await fs.writeFile(DB_PATH, JSON.stringify(DEFAULT_DATA, null, 2), 'utf8');
      return structuredClone(DEFAULT_DATA);
    }
    throw err;
  }
}

export function writeDB(data) {
  writeQueue = writeQueue.then(() =>
    fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf8')
  );
  return writeQueue;
}

export function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
