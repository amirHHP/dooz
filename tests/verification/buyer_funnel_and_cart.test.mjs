/**
 * Verification Tests: Buyer Funnel, Cart Pricing, Login Defaults & Route Separation
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from '../runner.mjs';
import { assert, assertEqual, assertDeepEqual } from '../harness/index.mjs';
import {
  SHIPPING_COST_TOMAN,
  calculateCartTotals,
  validateShippingInput,
  normalizeSupportedSizes,
  getDefaultSelectedSizes,
} from '../../src/lib/cart-pricing.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

describe('Cart Pricing & Single-Shipping Consolidation', () => {
  const blazerItem = {
    patternId: 'pat-001',
    slug: 'classic-tailored-blazer-coat',
    title: 'مانتو کتی کلاسیک',
    coverImage: '/images/patterns/classic-tailored-blazer-coat.svg',
    category: 'OUTERWEAR',
    price: 350000,
    printEnabled: true,
    printAddonPrice: 155000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    deliveryFormat: 'PRINTED',
    selectedSizes: ['38', '40'],
    paperFormat: 'A0_PLOTTER',
  };

  const trousersItem = {
    patternId: 'pat-004',
    slug: 'classic-straight-leg-trousers',
    title: 'شلوار راسته زنانه',
    coverImage: '/images/patterns/classic-straight-leg-trousers.svg',
    category: 'TROUSERS',
    price: 220000,
    printEnabled: true,
    printAddonPrice: 125000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    deliveryFormat: 'PRINTED',
    selectedSizes: ['38'],
    paperFormat: 'A0_PLOTTER',
  };

  const freeSkirtItem = {
    patternId: 'pat-005',
    slug: 'a-line-four-panel-skirt',
    title: 'دامن فون کلاسیک',
    coverImage: '/images/patterns/a-line-four-panel-skirt.svg',
    category: 'SKIRTS',
    price: 0,
    printEnabled: true,
    printAddonPrice: 95000,
    supportedSizes: ['36', '38', '40'],
    deliveryFormat: 'DIGITAL',
    selectedSizes: ['38'],
    paperFormat: 'A0_PLOTTER',
  };

  test('Digital-only cart charges zero shipping and respects owned patterns', () => {
    const res = calculateCartTotals(
      [
        { ...blazerItem, deliveryFormat: 'DIGITAL' },
        { ...trousersItem, deliveryFormat: 'DIGITAL' },
        freeSkirtItem,
      ],
      ['pat-001']
    );

    assertEqual(res.hasPrintedItems, false);
    assertEqual(res.shippingCost, 0);
    assertEqual(res.digitalTotal, 220000, 'Already owned blazer is 0; free skirt is 0');
    assertEqual(res.grandTotal, 220000);
    assertEqual(res.itemBreakdowns['pat-001'].alreadyOwnedDigital, true);
  });

  test('Multiple printed items in cart share ONE postal shipping cost (55,000 Toman)', () => {
    const res = calculateCartTotals([blazerItem, trousersItem]);

    assertEqual(res.hasPrintedItems, true);
    assertEqual(res.printedCount, 2);
    assertEqual(res.digitalTotal, 350000 + 220000);
    assertEqual(res.printTotal, 155000 + 125000);
    assertEqual(res.shippingCost, SHIPPING_COST_TOMAN, 'Single shipping fee across 2 printed items');
    assertEqual(res.grandTotal, 350000 + 220000 + 155000 + 125000 + SHIPPING_COST_TOMAN);
  });

  test('Shipping validation normalizes Persian digits and enforces 10-digit postal code', () => {
    const bad = validateShippingInput({
      recipientName: 'سارا محمدی',
      recipientPhone: '۰۹۱۲۳۴۵۶۷۸۹',
      province: 'تهران',
      city: 'تهران',
      address: 'خیابان ولیعصر پلاک ۱۰',
      postalCode: '۱۲۳۴۵',
    });
    assertEqual(bad.valid, false);

    const good = validateShippingInput({
      recipientName: 'سارا محمدی',
      recipientPhone: '۰۹۱۲۳۴۵۶۷۸۹',
      province: 'تهران',
      city: 'تهران',
      address: 'خیابان ولیعصر پلاک ۱۰',
      postalCode: '۱۴۱۵۵۱۲۳۴۵',
    });
    assertEqual(good.valid, true);
    if (good.valid) {
      assertEqual(good.normalizedPhone, '09123456789');
      assertEqual(good.normalizedPostal, '1415512345');
    }
  });

  test('Size normalization and default selection helpers handle empty/custom lists', () => {
    assertDeepEqual(normalizeSupportedSizes([]), ['36', '38', '40', '42', '44', '46']);
    assertDeepEqual(getDefaultSelectedSizes(['36', '38', '40']), ['38', '40']);
    assertDeepEqual(getDefaultSelectedSizes(['44', '46']), ['44']);
  });
});

describe('Buyer-First Storefront & Funnel Architecture', () => {
  test('Homepage prioritizes buyer search & pattern showcase instead of creator pitch', () => {
    const homeSource = fs.readFileSync(path.join(ROOT_DIR, 'src/app/page.tsx'), 'utf8');
    assert(!homeSource.includes('طرح و الگو بلدی اما سرمایه دوخت نداری؟'), 'Creator hero removed from homepage');
    assert(homeSource.includes('HeroSearchBar'), 'Homepage hero includes direct search bar');
    assert(homeSource.includes('FeaturedPatternsTabs'), 'Homepage showcases filterable patterns');
    assert(homeSource.includes('/creators'), 'Homepage links designers cleanly to /creators');
  });

  test('Dedicated public /creators landing page hosts creator pitch without auth redirect', () => {
    const creatorsPath = path.join(ROOT_DIR, 'src/app/creators/page.tsx');
    assert(fs.existsSync(creatorsPath), '/creators page exists');
    const source = fs.readFileSync(creatorsPath, 'utf8');
    assert(source.includes('طرح و الگو بلدی اما سرمایه دوخت نداری؟'), 'Creator hero lives on /creators');
    assert(source.includes('۸۰٪ سهم طراح'), 'Creator economics shown on /creators');
    assert(!source.includes('redirect("/login'), '/creators is publicly accessible without login wall');
  });

  test('Login defaults to buyer role (USER) and marketplace redirect', () => {
    const loginSource = fs.readFileSync(path.join(ROOT_DIR, 'src/app/login/page.tsx'), 'utf8');
    assert(loginSource.includes('rawCallbackUrl || "/marketplace"'), 'Default post-login redirect is /marketplace');
    assert(loginSource.includes('isCreatorIntent ? "CREATOR" : "USER"'), 'Default registration role is USER for buyers');
  });

  test('BuyBox and Library pass ?size= query param to download endpoint', () => {
    const buyBoxSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/marketplace/pattern-buy-box.tsx'),
      'utf8'
    );
    const librarySource = fs.readFileSync(path.join(ROOT_DIR, 'src/app/library/page.tsx'), 'utf8');
    assert(buyBoxSource.includes('selectedDownloadSize'), 'BuyBox includes download size selector');
    assert(buyBoxSource.includes('&size=${encodeURIComponent(selectedDownloadSize)}'), 'BuyBox passes size param to download');
    assert(librarySource.includes('&size=${encodeURIComponent(activeSize)}'), 'Library passes size param to download');
  });
});
