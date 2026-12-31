// Single source of truth for AlphaTails Shop Categories & Sub-Categories

export const SHOP_CATEGORIES = [
  {
    name: 'Pet Food',
    subCategories: [
      { name: 'Dog Food', children: ['Dry Food', 'Wet Food', 'Treats', 'Vet Diet'] },
      { name: 'Cat Food', children: ['Dry Food', 'Wet Food', 'Treats', 'Vet Diet'] },
      { name: 'Exotic Food', children: ['Birds', 'Fish', 'Tortoise'] },
    ],
  },
  {
    name: 'Accessories',
    subCategories: [
      { name: 'Collars' },
      { name: 'Leashes' },
      { name: 'Ropes' },
      { name: 'Chains' },
      { name: 'E-Collars' },
      { name: 'Muzzle/Mouth Guard' },
      { name: 'Bells/Name Tags' },
      { name: 'Dog Shoes & Socks' },
      { name: 'Training & Outdoor' },
      { name: 'Bowls' },
    ],
  },
  {
    name: 'Cosmetics',
    subCategories: [
      { name: 'Diapers' },
      { name: 'Wet Wipes' },
      { name: 'Training Pads' },
      { name: 'Powder' },
      { name: 'Dog Shampoos' },
      { name: 'Cat Shampoos' },
      { name: 'Oral Care' },
      { name: 'Pet Perfumes' },
    ],
  },
  {
    name: 'Rawhide Bones & Biscuits',
    subCategories: [
      { name: 'Chew Bones' },
      { name: 'Munchies' },
      { name: 'Biscuits' },
      { name: 'Rawhide Treats' },
    ],
  },
  {
    name: 'Toys',
    subCategories: [
      { name: 'Cat Toys' },
      { name: 'Dog Toys' },
    ],
  },
  {
    name: 'Cat Accessories',
    subCategories: [
      { name: 'Cat Litter' },
      { name: 'Cat Leash & Collars' },
      { name: 'Cat Litter Accessories' },
    ],
  },
  { name: 'Bedding', subCategories: [] },
  { name: 'Cages & Carriers', subCategories: [] },
];

export const CATEGORY_SEP = ' › ';

// Returns flat dropdown options for a given main category name
export function getSubCategoryOptions(categoryName, categoryList = SHOP_CATEGORIES) {
  const list = Array.isArray(categoryList) && categoryList.length > 0 ? categoryList : SHOP_CATEGORIES;
  const cat = list.find((c) => c.name === categoryName);
  if (!cat || !Array.isArray(cat.subCategories) || cat.subCategories.length === 0) return [];
  const options = [];
  for (const sub of cat.subCategories) {
    if (Array.isArray(sub.children) && sub.children.length > 0) {
      for (const child of sub.children) {
        options.push(`${sub.name}${CATEGORY_SEP}${child}`);
      }
    } else {
      options.push(sub.name);
    }
  }
  return options;
}

// Parse "Pet Food › Dog Food › Dry Food" -> { main: 'Pet Food', sub: 'Dog Food', child: 'Dry Food', subPath: 'Dog Food › Dry Food' }
export function parseProductCategory(raw) {
  const parts = String(raw || '')
    .split(/\s*[›>]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    main: parts[0] || '',
    sub: parts[1] || '',
    child: parts[2] || '',
    subPath: parts.slice(1).join(CATEGORY_SEP),
  };
}

export function formatProductCategory(main, subPath) {
  const cleanMain = String(main || '').trim();
  const cleanSub = String(subPath || '').trim();
  if (!cleanMain) return cleanSub;
  return cleanSub ? `${cleanMain}${CATEGORY_SEP}${cleanSub}` : cleanMain;
}
