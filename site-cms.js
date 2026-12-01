/**
 * VIKAMOUR Atelier - Dynamic Storefront CMS Engine
 * Applies administrator-configured section copy, visibility toggles, and images
 * from Supabase (`public.site_settings`) onto the storefront (`index.html` & `shop.html`).
 */

(function () {
  'use strict';

  const CMS_CACHE_KEY = 'vikamour_site_sections_v1';

  const DEFAULT_SITE_SECTIONS = {
    announcement_bar: {
      key: 'announcement_bar',
      title: 'Top Announcement Bar',
      visible: true,
      sort_order: 1,
      content: {
        shippingText: 'Complimentary Express Delivery across India on orders over ₹ 10,000',
        promoBadge: 'VIKA10',
        promoText: 'Use code for 10% off your first atelier order',
        returnsText: '30-Day Effortless Global Returns & Exchanges'
      }
    },
    hero_banner: {
      key: 'hero_banner',
      title: 'Festive Hero Banner & Billboard',
      visible: true,
      sort_order: 2,
      content: {
        modelImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
        modelAlt: 'Vikamour Festive Rani Pink Kurta Set',
        bagBrandText: 'वी | VIKAMOUR',
        bagTagline: 'She is Special',
        headline: 'HAPPINESS',
        subheadline: 'Beyond Special',
        billboardVisible: true,
        billboardBrand: 'VIKAMOUR',
        billboardBig: 'BIG',
        billboardSeason: 'END OF SEASON',
        billboardSale: 'SALE',
        billboardPrice: 'FLAT ₹999*',
        billboardTerms: '*T&C Apply',
        billboardUrl: 'shop.html?category=sale999'
      }
    },
    trust_bar: {
      key: 'trust_bar',
      title: 'Brand Guarantees Bar',
      visible: true,
      sort_order: 3,
      content: {
        items: [
          { title: 'Complimentary Express', description: 'Free tracked courier shipping across India on orders over ₹ 1,499.' },
          { title: 'Artisanal Heritage', description: 'Authentic Jaipur handblock, Lucknow zardozi & Banarasi weaves.' },
          { title: '15-Day Easy Returns', description: 'Effortless doorstep pickup & 100% money-back guarantee.' },
          { title: 'Direct From Weavers', description: 'Empowering traditional craft guilds across Rajasthan & Gujarat.' }
        ]
      }
    },
    categories_section: {
      key: 'categories_section',
      title: 'Curated Chapters (Category Grid)',
      visible: true,
      sort_order: 4,
      content: {
        kicker: 'Festive & Everyday Wardrobe',
        heading: 'Explore Curated Chapters',
        seasonLabel: 'Festive Edit 2026',
        cards: [
          { id: 'cat-1', countLabel: 'Everyday & Festive', title: 'Kurtas & Kurtis', cta: 'Explore Category →', url: 'shop.html?category=kurtas', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' },
          { id: 'cat-2', countLabel: 'Wedding & Celebration', title: 'Sets with Dupatta', cta: 'Explore Category →', url: 'shop.html?category=ethnic-sets-dupatta', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80' },
          { id: 'cat-3', countLabel: 'Modern Indo-Western', title: 'Contemporary Co-Ords', cta: 'Explore Category →', url: 'shop.html?category=co-ords', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80' },
          { id: 'cat-4', countLabel: 'Bandhani & Anarkali', title: 'Festive Maxi Dresses', cta: 'Explore Category →', url: 'shop.html?category=dresses', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' }
        ]
      }
    },
    catalog_section: {
      key: 'catalog_section',
      title: 'Homepage Catalog Showcase Header',
      visible: true,
      sort_order: 5,
      content: {
        kicker: 'The Festive Showcase',
        heading: 'Vikamour Ethnic Creations'
      }
    },
    editorial_lookbook: {
      key: 'editorial_lookbook',
      title: 'Editorial Lookbook Story',
      visible: true,
      sort_order: 6,
      content: {
        badgeText: 'Festive Special • Rani Pink Edition',
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        imageAlt: 'Vikamour Festive Lookbook',
        seasonLabel: 'Festive Edit 2026',
        title: 'Happiness Beyond Special: Heritage & Festive Radiance',
        description: "Every Vikamour ensemble is an ode to India's timeless artisanal craft traditions—from Jaipur's mud-resist handblock printing to Lucknow's delicate zardozi needlework and Chanderi's woven gold borders. Designed for joyous celebrations with breathable pure fabrics and effortless regal presence.",
        ctaText: 'Shop Festive Collection',
        ctaUrl: 'shop.html'
      }
    },
    reviews_section: {
      key: 'reviews_section',
      title: 'Community Reviews',
      visible: true,
      sort_order: 7,
      content: {
        kicker: 'Loved Across India',
        heading: 'Acclaimed By Our Festive Community',
        reviews: [
          { stars: '★★★★★', quoteTitle: '"The Rani Pink Set made Diwali unforgettable!"', body: '"The embroidery, fabric quality, and organza dupatta felt like a designer boutique outfit. Got endless compliments! Delivery to New Delhi was lightning fast."', initials: 'PS', authorName: 'Pooja Sharma', authorMeta: 'Verified Buyer • New Delhi' },
          { stars: '★★★★★', quoteTitle: '"Best Kurtis for work and festive days"', body: '"Ordered the Flat ₹999 kurtis and was stunned by the pure combed cotton quality. The stitching and fit are 10/10. Vikamour is my go-to ethnic wear brand now."', initials: 'AI', authorName: 'Ananya Iyer', authorMeta: 'Verified Buyer • Bengaluru' },
          { stars: '★★★★★', quoteTitle: '"Stunning tailoring & authentic Indian crafts"', body: '"Vikamour brings modern cuts to heritage textiles. The jacquard co-ord and anarkali sets have impeccable finish and a truly luxurious festive hand-feel."', initials: 'MS', authorName: 'Meera Sen', authorMeta: 'Fashion Stylist • Mumbai' }
        ]
      }
    },
    newsletter_section: {
      key: 'newsletter_section',
      title: 'VIP Newsletter Section',
      visible: true,
      sort_order: 8,
      content: {
        kicker: 'Atelier Privileges',
        title: 'Join The Vikamour Circle',
        description: 'Receive private runway previews, invitation-only seasonal capsule launches, and unlock a 10% privilege on your opening order with code VIKA10.',
        buttonText: 'Join The Atelier'
      }
    },
    shop_hero: {
      key: 'shop_hero',
      title: 'Shop Page Hero Banner',
      visible: true,
      sort_order: 9,
      content: {
        title: 'All Festive & Everyday Creations',
        subtitle: 'Explore authentic handblock prints, rich zardozi needlework, kalidar Anarkali sets with Banarasi dupattas, and Flat ₹999 festive deals. Handcrafted with breathable natural fabrics.'
      }
    }
  };

  function isSafeUrl(url, allowRelative = true) {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (/^(javascript|vbscript|data:text\/html):/i.test(trimmed)) return false;
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://localhost') || trimmed.startsWith('http://127.0.0.1')) return true;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
    if (allowRelative && (trimmed.startsWith('shop.html') || trimmed.startsWith('index.html') || trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('assets/'))) return true;
    return false;
  }

  function setText(selector, value) {
    if (value === undefined || value === null) return;
    document.querySelectorAll(selector).forEach(el => {
      el.textContent = String(value);
    });
  }

  function setImage(selector, url, altText) {
    if (!url || !isSafeUrl(url, true)) return;
    document.querySelectorAll(selector).forEach(img => {
      img.src = url.trim();
      if (altText) img.alt = String(altText);
    });
  }

  function setHref(selector, url) {
    if (!url || !isSafeUrl(url, true)) return;
    document.querySelectorAll(selector).forEach(el => {
      el.setAttribute('href', url.trim());
    });
  }

  function setSectionVisibility(selector, isVisible) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.style.display = isVisible === false ? 'none' : '';
  }

  function mergeSections(rows) {
    const merged = JSON.parse(JSON.stringify(DEFAULT_SITE_SECTIONS));
    if (Array.isArray(rows)) {
      rows.forEach(row => {
        if (!row || !row.key) return;
        const base = merged[row.key] || { key: row.key, title: row.title || row.key, visible: true, sort_order: 99, content: {} };
        merged[row.key] = {
          key: row.key,
          title: row.title || base.title,
          visible: row.visible !== undefined ? Boolean(row.visible) : base.visible,
          sort_order: row.sort_order !== undefined ? Number(row.sort_order) : base.sort_order,
          content: { ...base.content, ...(row.content || {}) },
          updated_at: row.updated_at || null
        };
      });
    } else if (rows && typeof rows === 'object') {
      Object.keys(rows).forEach(k => {
        const row = rows[k];
        if (!row) return;
        const base = merged[k] || { key: k, title: row.title || k, visible: true, sort_order: 99, content: {} };
        merged[k] = {
          key: k,
          title: row.title || base.title,
          visible: row.visible !== undefined ? Boolean(row.visible) : base.visible,
          sort_order: row.sort_order !== undefined ? Number(row.sort_order) : base.sort_order,
          content: { ...base.content, ...(row.content || {}) },
          updated_at: row.updated_at || null
        };
      });
    }
    return merged;
  }

  function applySectionsToDOM(sectionsMap) {
    if (!sectionsMap) return;

    // 1. Announcement Bar
    if (sectionsMap.announcement_bar) {
      const s = sectionsMap.announcement_bar;
      const c = s.content || {};
      setSectionVisibility('[data-cms-section="announcement_bar"]', s.visible);
      setText('[data-cms-field="announcement.shippingText"]', c.shippingText);
      setText('[data-cms-field="announcement.promoBadge"]', c.promoBadge);
      setText('[data-cms-field="announcement.promoText"]', c.promoText);
      setText('[data-cms-field="announcement.returnsText"]', c.returnsText);
    }

    // 2. Hero Banner
    if (sectionsMap.hero_banner) {
      const s = sectionsMap.hero_banner;
      const c = s.content || {};
      setSectionVisibility('#hero', s.visible);
      setImage('[data-cms-field="hero.modelImage"]', c.modelImage, c.modelAlt);
      setText('[data-cms-field="hero.bagBrandText"]', c.bagBrandText);
      setText('[data-cms-field="hero.bagTagline"]', c.bagTagline);
      setText('[data-cms-field="hero.headline"]', c.headline);
      setText('[data-cms-field="hero.subheadline"]', c.subheadline);

      const billboard = document.getElementById('heroSaleBillboardTrigger');
      if (billboard) {
        billboard.style.display = c.billboardVisible === false ? 'none' : '';
      }
      setHref('#heroSaleBillboardTrigger', c.billboardUrl);
      setText('[data-cms-field="hero.billboardBrand"]', c.billboardBrand);
      setText('[data-cms-field="hero.billboardBig"]', c.billboardBig);
      setText('[data-cms-field="hero.billboardSeason"]', c.billboardSeason);
      setText('[data-cms-field="hero.billboardSale"]', c.billboardSale);
      setText('[data-cms-field="hero.billboardPrice"]', c.billboardPrice);
      setText('[data-cms-field="hero.billboardTerms"]', c.billboardTerms);
    }

    // 3. Trust Bar
    if (sectionsMap.trust_bar) {
      const s = sectionsMap.trust_bar;
      const items = (s.content && s.content.items) || [];
      setSectionVisibility('.trust-bar', s.visible);
      items.forEach((item, idx) => {
        setText(`[data-cms-field="trust.${idx}.title"]`, item.title);
        setText(`[data-cms-field="trust.${idx}.description"]`, item.description);
      });
    }

    // 4. Categories Section
    if (sectionsMap.categories_section) {
      const s = sectionsMap.categories_section;
      const c = s.content || {};
      setSectionVisibility('#categories', s.visible);
      setText('[data-cms-field="categories.kicker"]', c.kicker);
      setText('[data-cms-field="categories.heading"]', c.heading);
      setText('[data-cms-field="categories.seasonLabel"]', c.seasonLabel);

      if (Array.isArray(c.cards)) {
        c.cards.forEach((card, idx) => {
          setImage(`[data-cms-field="categories.cards.${idx}.image"]`, card.image, card.title);
          setText(`[data-cms-field="categories.cards.${idx}.countLabel"]`, card.countLabel);
          setText(`[data-cms-field="categories.cards.${idx}.title"]`, card.title);
          setText(`[data-cms-field="categories.cards.${idx}.cta"]`, card.cta);
          const cardEl = document.querySelector(`[data-cms-card-idx="${idx}"]`);
          if (cardEl && card.url && isSafeUrl(card.url, true)) {
            cardEl.onclick = function () {
              window.location.href = card.url.trim();
            };
          }
        });
      }
    }

    // 5. Catalog Section Header
    if (sectionsMap.catalog_section) {
      const s = sectionsMap.catalog_section;
      const c = s.content || {};
      setSectionVisibility('#catalog', s.visible);
      setText('[data-cms-field="catalog.kicker"]', c.kicker);
      setText('[data-cms-field="catalog.heading"]', c.heading);
    }

    // 6. Editorial Lookbook
    if (sectionsMap.editorial_lookbook) {
      const s = sectionsMap.editorial_lookbook;
      const c = s.content || {};
      setSectionVisibility('#lookbook', s.visible);
      setText('[data-cms-field="lookbook.badgeText"]', c.badgeText);
      setImage('[data-cms-field="lookbook.image"]', c.image, c.imageAlt || c.title);
      setText('[data-cms-field="lookbook.seasonLabel"]', c.seasonLabel);
      setText('[data-cms-field="lookbook.title"]', c.title);
      setText('[data-cms-field="lookbook.description"]', c.description);
      setText('[data-cms-field="lookbook.ctaText"]', c.ctaText);
      setHref('[data-cms-field="lookbook.ctaUrl"]', c.ctaUrl);
    }

    // 7. Reviews Section
    if (sectionsMap.reviews_section) {
      const s = sectionsMap.reviews_section;
      const c = s.content || {};
      setSectionVisibility('#reviews', s.visible);
      setText('[data-cms-field="reviews.kicker"]', c.kicker);
      setText('[data-cms-field="reviews.heading"]', c.heading);
      if (Array.isArray(c.reviews)) {
        c.reviews.forEach((rev, idx) => {
          setText(`[data-cms-field="reviews.items.${idx}.stars"]`, rev.stars);
          setText(`[data-cms-field="reviews.items.${idx}.quoteTitle"]`, rev.quoteTitle);
          setText(`[data-cms-field="reviews.items.${idx}.body"]`, rev.body);
          setText(`[data-cms-field="reviews.items.${idx}.initials"]`, rev.initials);
          setText(`[data-cms-field="reviews.items.${idx}.authorName"]`, rev.authorName);
          setText(`[data-cms-field="reviews.items.${idx}.authorMeta"]`, rev.authorMeta);
        });
      }
    }

    // 8. Newsletter Section
    if (sectionsMap.newsletter_section) {
      const s = sectionsMap.newsletter_section;
      const c = s.content || {};
      setSectionVisibility('.newsletter-section', s.visible);
      setText('[data-cms-field="newsletter.kicker"]', c.kicker);
      setText('[data-cms-field="newsletter.title"]', c.title);
      setText('[data-cms-field="newsletter.description"]', c.description);
      setText('[data-cms-field="newsletter.buttonText"]', c.buttonText);
    }

    // 9. Shop Hero Section
    if (sectionsMap.shop_hero) {
      const s = sectionsMap.shop_hero;
      const c = s.content || {};
      setSectionVisibility('.shop-hero-section', s.visible);
      const isFiltered = new URLSearchParams(window.location.search).get('category');
      if (!isFiltered) {
        setText('[data-cms-field="shopHero.title"]', c.title);
      }
      setText('[data-cms-field="shopHero.subtitle"]', c.subtitle);
    }
  }

  async function initSiteCMS() {
    // 1. Apply cached sections immediately for zero-flicker rendering
    try {
      const cachedRaw = localStorage.getItem(CMS_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        applySectionsToDOM(mergeSections(cached));
      }
    } catch (e) {
      console.warn('[CMS] Cache read warning:', e);
    }

    // 2. Fetch live sections from Supabase if available
    if (window.VikamourSupabase && typeof window.VikamourSupabase.fetchSiteSettings === 'function') {
      try {
        const res = await window.VikamourSupabase.fetchSiteSettings();
        if (res && res.success && res.data && res.source === 'supabase') {
          const merged = mergeSections(res.data);
          applySectionsToDOM(merged);
          try {
            localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(merged));
          } catch (e) {}
          console.log(`✨ [Vikamour CMS] Applied ${Object.keys(res.data).length} live sections from Supabase`);
        }
      } catch (err) {
        console.warn('[CMS] Supabase fetch fallback:', err);
      }
    }
  }

  window.VikamourCMS = {
    defaults: DEFAULT_SITE_SECTIONS,
    mergeSections,
    applySectionsToDOM,
    isSafeUrl,
    cacheKey: CMS_CACHE_KEY,
    refresh: initSiteCMS
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteCMS);
  } else {
    initSiteCMS();
  }
})();
