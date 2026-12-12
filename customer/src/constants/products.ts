import { getProductImageUrl } from "./productImages";

import type {
  Product,
  ProductCategory,
} from "../types/product";

type DemoProduct = {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  originalPrice: number | null;
  description: string;
  image: string;
  rating: number;
  reviewCount: number;
  stock: number;
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
};

type ProductSeed = [
  name: string,
  brand: string,
  price: number,
  image: string,
  keywords: string
];

const IMAGES = {
  headphones: "photo-1505740420928-5e560c06d30e",
  watch: "photo-1523275335684-37898b6baf30",
  sneakers: "photo-1542291026-7eec264c27ff",
  backpack: "photo-1553062407-98eeb64c6a62",
  chair: "photo-1503602642458-232111445657",
  skincare: "photo-1556229010-6c3f2c9ca5f8",
  camera: "photo-1516035069371-29a1b244cc32",
  sunglasses: "photo-1511499767150-a48a237f0083",
  training: "photo-1549298916-b41d501d3772",
  lamp: "photo-1507473885765-e6ed057f782c",
  speaker: "photo-1608043152269-423dbba4e7e1",
  tshirt: "photo-1521572163474-6864f9cf17ab",
  laptop: "photo-1496181133206-80ce9b88a853",
  phone: "photo-1511707171634-5f897ff02aa9",
  keyboard: "photo-1587829741301-dc798b83add3",
  mouse: "photo-1527814050087-3793815479db",
  earbuds: "photo-1606220945770-b5b6c2c55bf1",
  monitor: "photo-1527443224154-c4a3942d3acf",
  jeans: "photo-1542272604-787c3835535d",
  jacket: "photo-1551028719-00167b16eac5",
  shirt: "photo-1598033129183-c4f50c736f10",
  dress: "photo-1595777457583-95e059d581b8",
  hoodie: "photo-1556821840-3a63f95609a7",
  sofa: "photo-1555041469-a586c61ea9bc",
  table: "photo-1533090481720-856c6e3c1fdc",
  plant: "photo-1485955900006-10f4d324d411",
  kitchen: "photo-1556911220-bff31c812dba",
  cushion: "photo-1584100936595-c0654b55a2e2",
  perfume: "photo-1541643600914-78b084683601",
  makeup: "photo-1522335789203-aabd1fc54bc9",
  cosmetics: "photo-1596462502278-27bfdc403348",
  fitness: "photo-1517836357463-d25dfeac3438",
  yoga: "photo-1544367567-0f2fcb009e0b",
  dumbbell: "photo-1517963628607-235ccdd5476c",
  bicycle: "photo-1485965120184-e220f721d03e",
  bottle: "photo-1602143407151-7111542de6e8",
  handbag: "photo-1584917865442-de89df76afd3",
  jewellery: "photo-1531995811006-35cb42e1a022",
  wallet: "photo-1627123424574-724758594e93",
  cap: "photo-1588850561407-ed78c282e89b",
};

function originalProduct(
  number: number,
  name: string,
  brand: string,
  category: ProductCategory,
  price: number,
  originalPrice: number,
  description: string,
  image: string,
  rating: number,
  reviewCount: number,
  stock: number,
  featured: boolean,
  bestseller: boolean,
  newArrival: boolean
): DemoProduct {
  return {
    id: `prod-${String(number).padStart(3, "0")}`,
    name,
    brand,
    category,
    price,
    originalPrice,
    description,
    image,
    rating,
    reviewCount,
    stock,
    featured,
    bestseller,
    newArrival,
  };
}

/* Preserve existing product IDs and pricing */

const originalCatalog: DemoProduct[] = [
  originalProduct(
    1,
    "Studio Wireless Headphones",
    "Studio",
    "electronics",
    4999,
    6999,
    "Immersive wireless audio with a comfortable over-ear design.",
    IMAGES.headphones,
    4.8, 128, 45, true, true, false
  ),

  originalProduct(
    2,
    "Everyday Smartwatch",
    "Pulse",
    "electronics",
    3499,
    4999,
    "Stay connected and track your everyday activities.",
    IMAGES.watch,
    4.6, 96, 32, true, true, false
  ),

  originalProduct(
    3,
    "Essential Urban Sneakers",
    "Stride",
    "fashion",
    2499,
    3299,
    "Contemporary sneakers designed for everyday comfort.",
    IMAGES.sneakers,
    4.7, 84, 60, true, false, true
  ),

  originalProduct(
    4,
    "Minimal Everyday Backpack",
    "Carry",
    "accessories",
    1899,
    2499,
    "A versatile backpack for work, travel and daily essentials.",
    IMAGES.backpack,
    4.5, 72, 28, true, false, true
  ),

  originalProduct(
    5,
    "Nordic Lounge Chair",
    "Forma",
    "home-living",
    7999,
    9999,
    "A timeless accent chair with a clean contemporary silhouette.",
    IMAGES.chair,
    4.9, 43, 12, true, false, true
  ),

  originalProduct(
    6,
    "Daily Skincare Essentials",
    "Bloom",
    "beauty",
    1299,
    1699,
    "A thoughtfully curated collection for your daily skincare routine.",
    IMAGES.skincare,
    4.7, 115, 80, false, true, false
  ),

  originalProduct(
    7,
    "Compact Digital Camera",
    "Focus",
    "electronics",
    12999,
    15999,
    "Capture everyday moments with a compact digital camera.",
    IMAGES.camera,
    4.8, 67, 18, true, false, true
  ),

  originalProduct(
    8,
    "Classic Polarized Sunglasses",
    "Sol",
    "accessories",
    999,
    1499,
    "Classic frames with polarized lenses for everyday outdoor wear.",
    IMAGES.sunglasses,
    4.5, 91, 55, false, true, false
  ),

  originalProduct(
    9,
    "Performance Training Shoes",
    "Stride",
    "sports-fitness",
    2999,
    3999,
    "Lightweight training shoes for an active everyday lifestyle.",
    IMAGES.training,
    4.6, 78, 40, false, true, false
  ),

  originalProduct(
    10,
    "Modern Table Lamp",
    "Forma",
    "home-living",
    2199,
    2999,
    "Bring warm lighting and contemporary style into your space.",
    IMAGES.lamp,
    4.7, 36, 24, false, false, true
  ),

  originalProduct(
    11,
    "Portable Wireless Speaker",
    "Studio",
    "electronics",
    1999,
    2799,
    "Take your favourite music anywhere with portable wireless audio.",
    IMAGES.speaker,
    4.6, 102, 36, true, true, false
  ),

  originalProduct(
    12,
    "Premium Cotton T-Shirt",
    "Essential",
    "fashion",
    799,
    1199,
    "A comfortable cotton wardrobe essential with a timeless fit.",
    IMAGES.tshirt,
    4.4, 142, 100, false, true, false
  ),
];

/* ELECTRONICS — 36 additional products */

const electronics: ProductSeed[] = [
  ["Nova 5G Smartphone", "Nova", 15999, IMAGES.phone, "mobile android smartphone 5g"],
  ["Nova Pro Smartphone", "Nova", 24999, IMAGES.phone, "mobile camera android phone"],
  ["PixelWave Smartphone", "PixelWave", 18999, IMAGES.phone, "mobile phone touchscreen"],
  ["Orbit Ultra Smartphone", "Orbit", 32999, IMAGES.phone, "premium mobile smartphone"],
  ["Vertex Slim Laptop", "Vertex", 42999, IMAGES.laptop, "computer notebook office student"],
  ["Vertex Pro Laptop", "Vertex", 64999, IMAGES.laptop, "computer programming productivity"],
  ["NovaBook Air Laptop", "Nova", 49999, IMAGES.laptop, "lightweight notebook computer"],
  ["Orbit Gaming Laptop", "Orbit", 74999, IMAGES.laptop, "gaming computer performance"],
  ["Studio Noise Cancelling Headphones", "Studio", 6999, IMAGES.headphones, "audio music anc wireless"],
  ["Studio Bass Headphones", "Studio", 2499, IMAGES.headphones, "audio bass music headset"],
  ["Orbit Gaming Headset", "Orbit", 2999, IMAGES.headphones, "gaming microphone headphones"],
  ["Pulse True Wireless Earbuds", "Pulse", 1999, IMAGES.earbuds, "bluetooth earphones tws"],
  ["Studio Pro Earbuds", "Studio", 3499, IMAGES.earbuds, "wireless audio earphones"],
  ["Nova Mini Earbuds", "Nova", 999, IMAGES.earbuds, "compact bluetooth earphones"],
  ["Pulse Active Smartwatch", "Pulse", 2499, IMAGES.watch, "fitness tracker wearable watch"],
  ["Pulse Elite Smartwatch", "Pulse", 5999, IMAGES.watch, "premium wearable fitness"],
  ["Orbit Fitness Band", "Orbit", 1499, IMAGES.watch, "activity tracker steps wearable"],
  ["Studio Party Speaker", "Studio", 4999, IMAGES.speaker, "bluetooth music party audio"],
  ["Studio Mini Bluetooth Speaker", "Studio", 899, IMAGES.speaker, "portable compact audio"],
  ["Studio Outdoor Speaker", "Studio", 2799, IMAGES.speaker, "outdoor music wireless"],
  ["Vertex Mechanical Keyboard", "Vertex", 3499, IMAGES.keyboard, "computer typing gaming rgb"],
  ["Vertex Wireless Keyboard", "Vertex", 1299, IMAGES.keyboard, "office computer typing"],
  ["Orbit RGB Gaming Keyboard", "Orbit", 2499, IMAGES.keyboard, "gaming mechanical keyboard"],
  ["Vertex Compact Keyboard", "Vertex", 999, IMAGES.keyboard, "portable office keyboard"],
  ["Vertex Wireless Mouse", "Vertex", 699, IMAGES.mouse, "computer mouse office"],
  ["Orbit Precision Gaming Mouse", "Orbit", 1499, IMAGES.mouse, "gaming rgb mouse"],
  ["Nova Silent Mouse", "Nova", 899, IMAGES.mouse, "silent wireless computer mouse"],
  ["Vertex 24 Inch Monitor", "Vertex", 8999, IMAGES.monitor, "display screen computer full hd"],
  ["Orbit Gaming Monitor", "Orbit", 14999, IMAGES.monitor, "gaming display high refresh"],
  ["Vertex UltraWide Monitor", "Vertex", 21999, IMAGES.monitor, "wide screen productivity"],
  ["Focus Travel Camera", "Focus", 16999, IMAGES.camera, "photography travel digital"],
  ["Focus Pro Mirrorless Camera", "Focus", 54999, IMAGES.camera, "professional photography camera"],
  ["Focus Vintage Camera", "Focus", 9999, IMAGES.camera, "retro photography digital"],
  ["Nova Student Notebook", "Nova", 29999, IMAGES.laptop, "budget laptop college study"],
  ["Studio Premium Audio Headset", "Studio", 8999, IMAGES.headphones, "premium wireless audio"],
  ["Pulse Adventure Smartwatch", "Pulse", 4499, IMAGES.watch, "outdoor sports wearable"],
];

/* FASHION — 38 additional products */

const fashion: ProductSeed[] = [
  ["Essential Oversized T-Shirt", "Essential", 699, IMAGES.tshirt, "casual cotton oversized clothing"],
  ["Essential Classic Crew Neck", "Essential", 599, IMAGES.tshirt, "cotton basic casual tshirt"],
  ["Urban Graphic T-Shirt", "Urban", 899, IMAGES.tshirt, "printed streetwear casual"],
  ["Urban Relaxed Fit T-Shirt", "Urban", 799, IMAGES.tshirt, "relaxed casual clothing"],
  ["Essential Premium Polo", "Essential", 1199, IMAGES.tshirt, "polo cotton smart casual"],
  ["Essential Everyday Black Tee", "Essential", 549, IMAGES.tshirt, "black cotton casual tshirt"],
  ["Essential Everyday White Tee", "Essential", 549, IMAGES.tshirt, "white cotton casual tshirt"],
  ["Urban Slim Fit Jeans", "Urban", 1499, IMAGES.jeans, "denim trousers pants"],
  ["Urban Straight Fit Jeans", "Urban", 1799, IMAGES.jeans, "denim casual jeans"],
  ["Urban Relaxed Denim Jeans", "Urban", 1999, IMAGES.jeans, "relaxed denim trousers"],
  ["Urban Classic Blue Denim", "Urban", 1599, IMAGES.jeans, "blue jeans casual"],
  ["Urban Black Denim Jeans", "Urban", 1699, IMAGES.jeans, "black jeans trousers"],
  ["Urban Vintage Wash Jeans", "Urban", 1899, IMAGES.jeans, "vintage denim fashion"],
  ["Essential Oxford Shirt", "Essential", 1299, IMAGES.shirt, "formal cotton office shirt"],
  ["Essential Linen Shirt", "Essential", 1499, IMAGES.shirt, "summer linen casual shirt"],
  ["Essential Formal White Shirt", "Essential", 1199, IMAGES.shirt, "office formal wear"],
  ["Urban Checked Casual Shirt", "Urban", 999, IMAGES.shirt, "checked casual clothing"],
  ["Urban Denim Shirt", "Urban", 1399, IMAGES.shirt, "denim casual shirt"],
  ["Urban Classic Jacket", "Urban", 2999, IMAGES.jacket, "winter outerwear jacket"],
  ["Urban Premium Biker Jacket", "Urban", 3999, IMAGES.jacket, "biker outerwear fashion"],
  ["Urban Lightweight Jacket", "Urban", 1999, IMAGES.jacket, "lightweight casual outerwear"],
  ["Urban Streetwear Jacket", "Urban", 2499, IMAGES.jacket, "streetwear winter jacket"],
  ["Essential Classic Hoodie", "Essential", 1499, IMAGES.hoodie, "winter sweatshirt hoodie"],
  ["Urban Oversized Hoodie", "Urban", 1799, IMAGES.hoodie, "streetwear oversized sweatshirt"],
  ["Essential Everyday Hoodie", "Essential", 1299, IMAGES.hoodie, "casual winter clothing"],
  ["Urban Premium Hoodie", "Urban", 2199, IMAGES.hoodie, "premium cotton sweatshirt"],
  ["Aura Summer Dress", "Aura", 1499, IMAGES.dress, "women summer casual dress"],
  ["Aura Floral Midi Dress", "Aura", 1999, IMAGES.dress, "floral women fashion"],
  ["Aura Classic Evening Dress", "Aura", 2999, IMAGES.dress, "evening party fashion"],
  ["Aura Everyday Maxi Dress", "Aura", 1799, IMAGES.dress, "long casual dress"],
  ["Aura Weekend Dress", "Aura", 1299, IMAGES.dress, "weekend women clothing"],
  ["Stride Classic White Sneakers", "Stride", 1999, IMAGES.sneakers, "white casual shoes footwear"],
  ["Stride Retro Sneakers", "Stride", 2799, IMAGES.sneakers, "retro casual footwear"],
  ["Stride Street Sneakers", "Stride", 2299, IMAGES.sneakers, "streetwear casual shoes"],
  ["Stride Everyday Canvas Shoes", "Stride", 1299, IMAGES.sneakers, "canvas footwear casual"],
  ["Stride Premium Urban Shoes", "Stride", 3499, IMAGES.sneakers, "premium casual footwear"],
  ["Stride Weekend Sneakers", "Stride", 1799, IMAGES.sneakers, "weekend casual shoes"],
  ["Stride Minimal Sneakers", "Stride", 2199, IMAGES.sneakers, "minimal lifestyle footwear"],
];

/* HOME & LIVING — 33 additional products */

const homeLiving: ProductSeed[] = [
  ["Forma Scandinavian Accent Chair", "Forma", 6499, IMAGES.chair, "furniture seating living room"],
  ["Forma Classic Dining Chair", "Forma", 3999, IMAGES.chair, "dining furniture seating"],
  ["Forma Modern Reading Chair", "Forma", 8999, IMAGES.chair, "reading furniture lounge"],
  ["Forma Minimal Office Chair", "Forma", 5999, IMAGES.chair, "office seating furniture"],
  ["Forma Premium Lounge Chair", "Forma", 11999, IMAGES.chair, "premium living room furniture"],
  ["Forma Compact Two Seater Sofa", "Forma", 15999, IMAGES.sofa, "couch living room furniture"],
  ["Forma Modern Three Seater Sofa", "Forma", 24999, IMAGES.sofa, "sofa couch furniture"],
  ["Forma Nordic Fabric Sofa", "Forma", 21999, IMAGES.sofa, "fabric seating home decor"],
  ["Forma Premium Lounge Sofa", "Forma", 34999, IMAGES.sofa, "premium living room couch"],
  ["Forma Minimal Coffee Table", "Forma", 4499, IMAGES.table, "wooden table living room"],
  ["Forma Compact Side Table", "Forma", 2499, IMAGES.table, "side table furniture"],
  ["Forma Modern Study Desk", "Forma", 6999, IMAGES.table, "study office desk furniture"],
  ["Forma Nordic Dining Table", "Forma", 12999, IMAGES.table, "dining room furniture"],
  ["Forma Wooden Console Table", "Forma", 5499, IMAGES.table, "wood furniture home"],
  ["Glow Ambient Table Lamp", "Glow", 1499, IMAGES.lamp, "lighting bedside decor"],
  ["Glow Minimal Desk Lamp", "Glow", 999, IMAGES.lamp, "study lighting desk"],
  ["Glow Premium Bedside Lamp", "Glow", 2799, IMAGES.lamp, "bedroom warm lighting"],
  ["Glow Classic Reading Lamp", "Glow", 1799, IMAGES.lamp, "reading study light"],
  ["Glow Nordic Accent Lamp", "Glow", 2499, IMAGES.lamp, "decorative lighting home"],
  ["Leaf Indoor Plant", "Leaf", 499, IMAGES.plant, "green indoor gardening decor"],
  ["Leaf Desktop Succulent", "Leaf", 299, IMAGES.plant, "small plant office desk"],
  ["Leaf Premium Ceramic Planter", "Leaf", 799, IMAGES.plant, "ceramic pot gardening"],
  ["Leaf Living Room Plant", "Leaf", 999, IMAGES.plant, "indoor greenery decor"],
  ["Leaf Minimal Plant Set", "Leaf", 1299, IMAGES.plant, "plant collection home"],
  ["Nest Kitchen Essentials Set", "Nest", 2499, IMAGES.kitchen, "kitchen cooking utensils"],
  ["Nest Premium Cookware Set", "Nest", 4999, IMAGES.kitchen, "cooking kitchen cookware"],
  ["Nest Everyday Kitchen Kit", "Nest", 1499, IMAGES.kitchen, "kitchen accessories cooking"],
  ["Nest Modern Dining Set", "Nest", 2999, IMAGES.kitchen, "dinnerware kitchen dining"],
  ["Nest Soft Cushion", "Nest", 499, IMAGES.cushion, "pillow sofa decor"],
  ["Nest Premium Cushion Set", "Nest", 1299, IMAGES.cushion, "cushions home decor"],
  ["Nest Textured Throw Pillow", "Nest", 699, IMAGES.cushion, "decorative pillow bedroom"],
  ["Nest Nordic Cushion Collection", "Nest", 1499, IMAGES.cushion, "living room cushions"],
  ["Nest Everyday Comfort Pillow", "Nest", 899, IMAGES.cushion, "soft pillow home"],
];

/* BEAUTY — 29 additional products */

const beauty: ProductSeed[] = [
  ["Bloom Gentle Face Cleanser", "Bloom", 399, IMAGES.skincare, "face wash skincare cleanser"],
  ["Bloom Hydrating Moisturizer", "Bloom", 599, IMAGES.skincare, "face cream hydration"],
  ["Bloom Daily Sunscreen", "Bloom", 699, IMAGES.skincare, "sun protection skincare"],
  ["Bloom Vitamin C Serum", "Bloom", 799, IMAGES.skincare, "face serum skincare"],
  ["Bloom Hydrating Face Serum", "Bloom", 899, IMAGES.skincare, "hydration face serum"],
  ["Bloom Daily Face Toner", "Bloom", 449, IMAGES.skincare, "toner facial skincare"],
  ["Bloom Night Care Cream", "Bloom", 999, IMAGES.skincare, "night moisturizer face"],
  ["Bloom Gentle Exfoliating Scrub", "Bloom", 499, IMAGES.skincare, "face scrub skincare"],
  ["Bloom Daily Body Lotion", "Bloom", 549, IMAGES.skincare, "body care moisturizer"],
  ["Bloom Refreshing Body Wash", "Bloom", 399, IMAGES.skincare, "bath shower body care"],
  ["Bloom Nourishing Hand Cream", "Bloom", 299, IMAGES.skincare, "hand moisturizer cream"],
  ["Bloom Complete Skincare Kit", "Bloom", 1999, IMAGES.skincare, "skincare gift collection"],
  ["Bloom Travel Skincare Set", "Bloom", 899, IMAGES.skincare, "travel face care kit"],
  ["Aura Everyday Lipstick", "Aura", 499, IMAGES.makeup, "lip makeup cosmetics"],
  ["Aura Matte Lip Collection", "Aura", 899, IMAGES.cosmetics, "lipstick matte makeup"],
  ["Aura Natural Makeup Kit", "Aura", 1499, IMAGES.makeup, "makeup cosmetics face"],
  ["Aura Premium Foundation", "Aura", 999, IMAGES.cosmetics, "face foundation makeup"],
  ["Aura Everyday Concealer", "Aura", 599, IMAGES.cosmetics, "concealer face cosmetics"],
  ["Aura Professional Brush Set", "Aura", 1299, IMAGES.makeup, "makeup brushes tools"],
  ["Aura Classic Eyeshadow Palette", "Aura", 899, IMAGES.cosmetics, "eye shadow makeup"],
  ["Aura Everyday Blush", "Aura", 499, IMAGES.cosmetics, "cheek blush cosmetics"],
  ["Aura Complete Beauty Collection", "Aura", 2499, IMAGES.makeup, "beauty makeup gift set"],
  ["Sol Fresh Eau De Parfum", "Sol", 1299, IMAGES.perfume, "fragrance perfume fresh"],
  ["Sol Midnight Fragrance", "Sol", 1799, IMAGES.perfume, "evening perfume fragrance"],
  ["Sol Floral Eau De Parfum", "Sol", 1499, IMAGES.perfume, "floral perfume scent"],
  ["Sol Classic Signature Perfume", "Sol", 1999, IMAGES.perfume, "signature fragrance"],
  ["Sol Ocean Breeze Perfume", "Sol", 999, IMAGES.perfume, "fresh ocean fragrance"],
  ["Sol Luxury Fragrance Collection", "Sol", 2999, IMAGES.perfume, "premium perfume gift set"],
  ["Sol Everyday Travel Perfume", "Sol", 599, IMAGES.perfume, "portable travel fragrance"],
];

/* SPORTS & FITNESS — 29 additional products */

const sportsFitness: ProductSeed[] = [
  ["Stride Road Running Shoes", "Stride", 3499, IMAGES.training, "running athletic footwear"],
  ["Stride Marathon Running Shoes", "Stride", 4999, IMAGES.training, "marathon running sports"],
  ["Stride Gym Training Sneakers", "Stride", 2499, IMAGES.training, "gym workout shoes"],
  ["Stride Lightweight Running Shoes", "Stride", 2799, IMAGES.training, "lightweight sports shoes"],
  ["Stride Trail Running Shoes", "Stride", 3999, IMAGES.training, "trail outdoor footwear"],
  ["Stride Everyday Walking Shoes", "Stride", 1999, IMAGES.training, "walking fitness shoes"],
  ["Stride Professional Training Shoes", "Stride", 5499, IMAGES.training, "professional workout footwear"],
  ["Motion Classic Yoga Mat", "Motion", 799, IMAGES.yoga, "yoga exercise mat"],
  ["Motion Premium Yoga Mat", "Motion", 1499, IMAGES.yoga, "premium yoga fitness"],
  ["Motion Travel Yoga Mat", "Motion", 999, IMAGES.yoga, "portable yoga exercise"],
  ["Motion Studio Yoga Kit", "Motion", 1999, IMAGES.yoga, "yoga workout accessories"],
  ["Motion Beginner Yoga Set", "Motion", 1299, IMAGES.yoga, "beginner fitness yoga"],
  ["Motion 2kg Dumbbell Set", "Motion", 899, IMAGES.dumbbell, "weights strength workout"],
  ["Motion 5kg Dumbbell Set", "Motion", 1799, IMAGES.dumbbell, "gym strength training weights"],
  ["Motion 10kg Dumbbell Set", "Motion", 2999, IMAGES.dumbbell, "heavy strength training"],
  ["Motion Adjustable Dumbbell", "Motion", 4499, IMAGES.dumbbell, "adjustable gym weights"],
  ["Motion Home Gym Weight Kit", "Motion", 5999, IMAGES.dumbbell, "home gym workout weights"],
  ["Motion Resistance Training Kit", "Motion", 799, IMAGES.fitness, "resistance bands exercise"],
  ["Motion Home Workout Kit", "Motion", 1499, IMAGES.fitness, "home exercise fitness"],
  ["Motion Professional Fitness Kit", "Motion", 2999, IMAGES.fitness, "gym training equipment"],
  ["Motion Strength Training Set", "Motion", 3499, IMAGES.fitness, "strength exercise equipment"],
  ["Motion Core Workout Set", "Motion", 1299, IMAGES.fitness, "core abdominal exercise"],
  ["Trail Urban Bicycle", "Trail", 12999, IMAGES.bicycle, "cycling bicycle city"],
  ["Trail Mountain Bicycle", "Trail", 18999, IMAGES.bicycle, "mountain cycling outdoor"],
  ["Trail Road Bicycle", "Trail", 22999, IMAGES.bicycle, "road cycling sports"],
  ["Trail Weekend Bicycle", "Trail", 9999, IMAGES.bicycle, "casual cycling bicycle"],
  ["Motion Sports Water Bottle", "Motion", 499, IMAGES.bottle, "hydration gym water bottle"],
  ["Motion Insulated Gym Bottle", "Motion", 899, IMAGES.bottle, "insulated sports hydration"],
  ["Motion Premium Training Bottle", "Motion", 1199, IMAGES.bottle, "fitness hydration bottle"],
];

/* ACCESSORIES — 23 additional products */

const accessories: ProductSeed[] = [
  ["Carry Professional Laptop Backpack", "Carry", 2499, IMAGES.backpack, "laptop bag office travel"],
  ["Carry Urban Travel Backpack", "Carry", 2999, IMAGES.backpack, "travel bag luggage"],
  ["Carry Student Backpack", "Carry", 999, IMAGES.backpack, "school college bag"],
  ["Carry Compact Daypack", "Carry", 1299, IMAGES.backpack, "small backpack everyday"],
  ["Carry Adventure Backpack", "Carry", 3499, IMAGES.backpack, "outdoor travel hiking bag"],
  ["Carry Premium Office Backpack", "Carry", 3999, IMAGES.backpack, "business laptop bag"],
  ["Aura Classic Handbag", "Aura", 1999, IMAGES.handbag, "women handbag fashion"],
  ["Aura Premium Shoulder Bag", "Aura", 2999, IMAGES.handbag, "shoulder handbag"],
  ["Aura Everyday Tote Bag", "Aura", 1499, IMAGES.handbag, "tote shopping handbag"],
  ["Aura Compact Crossbody Bag", "Aura", 1299, IMAGES.handbag, "crossbody fashion bag"],
  ["Aura Signature Handbag", "Aura", 3999, IMAGES.handbag, "premium fashion handbag"],
  ["Sol Aviator Sunglasses", "Sol", 1299, IMAGES.sunglasses, "aviator eyewear sunglasses"],
  ["Sol Retro Sunglasses", "Sol", 899, IMAGES.sunglasses, "retro fashion eyewear"],
  ["Sol Premium Polarized Eyewear", "Sol", 1999, IMAGES.sunglasses, "polarized sunglasses"],
  ["Sol Urban Sunglasses", "Sol", 799, IMAGES.sunglasses, "casual eyewear fashion"],
  ["Carry Classic Wallet", "Carry", 699, IMAGES.wallet, "wallet card holder"],
  ["Carry Premium Slim Wallet", "Carry", 1199, IMAGES.wallet, "slim wallet accessory"],
  ["Carry Everyday Card Holder", "Carry", 499, IMAGES.wallet, "compact card holder wallet"],
  ["Aura Minimal Necklace", "Aura", 999, IMAGES.jewellery, "necklace jewellery fashion"],
  ["Aura Classic Bracelet", "Aura", 799, IMAGES.jewellery, "bracelet jewellery accessory"],
  ["Aura Premium Jewellery Set", "Aura", 2499, IMAGES.jewellery, "fashion jewellery gift set"],
  ["Urban Classic Baseball Cap", "Urban", 499, IMAGES.cap, "cap hat streetwear"],
  ["Urban Premium Casual Cap", "Urban", 699, IMAGES.cap, "casual hat accessory"],
];

/* Deterministic catalog generation */

const categorySeeds: {
  category: ProductCategory;
  products: ProductSeed[];
}[] = [
  {
    category: "electronics",
    products: electronics,
  },
  {
    category: "fashion",
    products: fashion,
  },
  {
    category: "home-living",
    products: homeLiving,
  },
  {
    category: "beauty",
    products: beauty,
  },
  {
    category: "sports-fitness",
    products: sportsFitness,
  },
  {
    category: "accessories",
    products: accessories,
  },
];

function createExpandedCatalog(): DemoProduct[] {
  const products: DemoProduct[] = [];

  let nextId = 13;

  for (const group of categorySeeds) {
    for (const seed of group.products) {
      const [
        name,
        brand,
        price,
        image,
        keywords,
      ] = seed;

      const number = nextId++;

      const discount =
        15 + (number % 6) * 5;

      const originalPrice =
        Math.ceil(
          (price / (1 - discount / 100)) / 100
        ) * 100 - 1;

      products.push({
        id: `prod-${String(number).padStart(3, "0")}`,

        name,
        brand,
        category: group.category,
        price,
        originalPrice,

        description:
          `${name} by ${brand}. ` +
          `Explore our curated ${group.category.replace(/-/g, " ")} collection. ` +
          `Discover ${keywords}.`,

        image,

        rating:
          Number(
            (4.1 + (number % 9) / 10)
              .toFixed(1)
          ),

        reviewCount:
          20 + ((number * 17) % 480),

        stock:
          number % 23 === 0
            ? 0
            : 5 + ((number * 13) % 96),

        featured:
          number % 11 === 0,

        bestseller:
          number % 5 === 0,

        newArrival:
          number % 7 === 0,
      });
    }
  }

  return products;
}

const catalog: DemoProduct[] = [
  ...originalCatalog,
  ...createExpandedCatalog(),
];

const DEMO_TIMESTAMP =
  "2026-12-01T00:00:00.000Z";

function createSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createImageUrl(image: string): string {
  return (
    `https://images.unsplash.com/${image}` +
    "?auto=format&fit=crop&w=600&q=75"
  );
}

function createProductTags(
  item: DemoProduct
): string[] {
  const category =
    item.category.replace(/-/g, " ");

  const searchWords =
    `${item.name} ${item.description}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2);

  return Array.from(
    new Set([
      item.category,
      category,
      item.brand.toLowerCase(),

      ...searchWords,

      ...(item.featured
        ? ["featured"]
        : []),

      ...(item.bestseller
        ? ["bestseller"]
        : []),

      ...(item.newArrival
        ? ["new-arrival"]
        : []),

      ...(item.stock > 0
        ? ["in-stock"]
        : ["out-of-stock"]),
    ])
  );
}

export const DEMO_PRODUCTS: Product[] =
  catalog.map((item, index) => ({
    id: item.id,

    sku:
      `AH-${String(index + 1).padStart(4, "0")}`,

    slug: createSlug(item.name),

    name: item.name,
    brand: item.brand,

    description: item.description,
    shortDescription: item.description,

    category: item.category,

    price: item.price,
    originalPrice: item.originalPrice,

    currency: "INR",

    images: [
      {
        id: `${item.id}-image-01`,

        url: getProductImageUrl(item.id, createImageUrl(item.image)),

        alt: item.name,

        isPrimary: true,
      },
    ],

    variants: [],

    specifications: [
      {
        label: "Brand",
        value: item.brand,
      },
      {
        label: "Category",
        value: item.category.replace(/-/g, " "),
      },
      {
        label: "Product code",
        value:
          `AH-${String(index + 1).padStart(4, "0")}`,
      },
      {
        label: "Availability",
        value:
          item.stock > 0
            ? "In stock"
            : "Out of stock",
      },
      {
        label: "Catalog",
        value: "AutoHeal Demo Collection",
      },
    ],

    rating: item.rating,

    reviewCount: item.reviewCount,

    stock: item.stock,

    status:
      item.stock > 0
        ? "active"
        : "out_of_stock",

    featured: item.featured,

    bestseller: item.bestseller,

    newArrival: item.newArrival,

    tags: createProductTags(item),

    createdAt: DEMO_TIMESTAMP,

    updatedAt: DEMO_TIMESTAMP,
  }));

/* Product collections */

export const FEATURED_PRODUCTS =
  DEMO_PRODUCTS.filter(
    (product) => product.featured
  );

export const BESTSELLER_PRODUCTS =
  DEMO_PRODUCTS.filter(
    (product) => product.bestseller
  );

export const NEW_ARRIVAL_PRODUCTS =
  DEMO_PRODUCTS.filter(
    (product) => product.newArrival
  );

/* Fast product lookup */

const PRODUCT_ID_MAP =
  new Map<string, Product>(
    DEMO_PRODUCTS.map(
      (product) => [
        product.id,
        product,
      ]
    )
  );

const PRODUCT_SLUG_MAP =
  new Map<string, Product>(
    DEMO_PRODUCTS.map(
      (product) => [
        product.slug,
        product,
      ]
    )
  );

export function getDemoProductById(
  id: string
): Product | undefined {
  return PRODUCT_ID_MAP.get(id);
}

export function getDemoProductBySlug(
  slug: string
): Product | undefined {
  return PRODUCT_SLUG_MAP.get(slug);
}

export function getDemoProductsByCategory(
  category: ProductCategory
): Product[] {
  return DEMO_PRODUCTS.filter(
    (product) =>
      product.category === category
  );
}

/* Extended search support */

export function searchDemoProducts(
  query: string
): Product[] {
  const normalizedQuery =
    query.trim().toLowerCase();

  if (!normalizedQuery) {
    return [...DEMO_PRODUCTS];
  }

  const terms =
    normalizedQuery.split(/\s+/);

  return DEMO_PRODUCTS
    .filter((product) => {
      const searchableText = [
        product.name,
        product.brand,
        product.sku,
        product.category,
        product.description,
        ...product.tags,
      ]
        .join(" ")
        .toLowerCase();

      return terms.every(
        (term) =>
          searchableText.includes(term)
      );
    })
    .sort((first, second) => {
      const firstExact =
        first.name
          .toLowerCase()
          .includes(normalizedQuery);

      const secondExact =
        second.name
          .toLowerCase()
          .includes(normalizedQuery);

      if (firstExact !== secondExact) {
        return firstExact ? -1 : 1;
      }

      return second.rating - first.rating;
    });
}

export function getDemoProductBySku(
  sku: string
): Product | undefined {
  const normalizedSku =
    sku.trim().toUpperCase();

  return DEMO_PRODUCTS.find(
    (product) =>
      product.sku === normalizedSku
  );
}

export function getDemoProductsByBrand(
  brand: string
): Product[] {
  const normalizedBrand =
    brand.trim().toLowerCase();

  return DEMO_PRODUCTS.filter(
    (product) =>
      product.brand.toLowerCase() ===
      normalizedBrand
  );
}

export function getAvailableDemoProducts():
  Product[] {
  return DEMO_PRODUCTS.filter(
    (product) =>
      product.status === "active" &&
      product.stock > 0
  );
}

export const DEMO_BRANDS =
  Array.from(
    new Set(
      DEMO_PRODUCTS.map(
        (product) => product.brand
      )
    )
  ).sort();

/* Catalog statistics */

export const DEMO_CATALOG_STATS = {
  totalProducts: DEMO_PRODUCTS.length,

  totalBrands: DEMO_BRANDS.length,

  availableProducts:
    DEMO_PRODUCTS.filter(
      (product) => product.stock > 0
    ).length,

  outOfStockProducts:
    DEMO_PRODUCTS.filter(
      (product) => product.stock === 0
    ).length,

  featuredProducts:
    FEATURED_PRODUCTS.length,

  bestsellerProducts:
    BESTSELLER_PRODUCTS.length,

  newArrivalProducts:
    NEW_ARRIVAL_PRODUCTS.length,

  categories: {
    electronics:
      getDemoProductsByCategory(
        "electronics"
      ).length,

    fashion:
      getDemoProductsByCategory(
        "fashion"
      ).length,

    "home-living":
      getDemoProductsByCategory(
        "home-living"
      ).length,

    beauty:
      getDemoProductsByCategory(
        "beauty"
      ).length,

    "sports-fitness":
      getDemoProductsByCategory(
        "sports-fitness"
      ).length,

    accessories:
      getDemoProductsByCategory(
        "accessories"
      ).length,
  },
};

export default DEMO_PRODUCTS;