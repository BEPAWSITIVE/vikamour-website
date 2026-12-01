/**
 * VIKAMOUR Atelier - Unified Search Engine & Global Header Search Overlay
 * Provides tokenized multi-field product matching and interactive header search.
 */

(function () {
  'use strict';

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getCatalogProducts() {
    if (typeof state !== 'undefined' && Array.isArray(state.products) && state.products.length > 0) {
      return state.products;
    }
    if (typeof shopState !== 'undefined' && Array.isArray(shopState.products) && shopState.products.length > 0) {
      return shopState.products;
    }
    if (typeof VIKAMOUR_PRODUCTS !== 'undefined' && Array.isArray(VIKAMOUR_PRODUCTS)) {
      return VIKAMOUR_PRODUCTS;
    }
    return [];
  }

  function formatSearchPrice(amount) {
    if (typeof formatPrice === 'function') return formatPrice(amount);
    return `₹ ${Number(amount || 0).toLocaleString('en-IN')}`;
  }

  /**
   * Checks whether a product matches all whitespace-separated query tokens
   * across title, subtitle, category, fabric, occasion, colors, badge, price, and description.
   */
  function matchesProductQuery(item, rawQuery) {
    const clean = String(rawQuery || '').trim().toLowerCase();
    if (!clean) return true;

    const colorsStr = Array.isArray(item.colors)
      ? item.colors.map(c => (typeof c === 'string' ? c : (c && c.name) || '')).join(' ')
      : '';

    const haystack = [
      item.name,
      item.subtitle,
      item.category,
      item.fabric,
      item.fabricLabel,
      item.occasion,
      item.occasionLabel,
      item.badge,
      item.description,
      item.composition,
      item.origin,
      colorsStr,
      item.price !== undefined && item.price !== null ? String(item.price) : '',
      (item.isSale999 || Number(item.price) <= 999) ? 'flat 999 sale deal' : ''
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const tokens = clean.split(/\s+/).filter(Boolean);
    return tokens.every(token => haystack.includes(token));
  }

  function openGlobalSearch() {
    const overlay = document.getElementById('globalSearchOverlay');
    const input = document.getElementById('globalSearchInput');
    if (!overlay) return;

    overlay.classList.add('active');
    document.body.classList.add('modal-open');

    // Sync from page search input if populated
    const pageInput = document.getElementById('catalogSearchInput') || document.getElementById('shopSearchInput');
    if (input && pageInput && !input.value && pageInput.value) {
      input.value = pageInput.value;
    }

    renderGlobalSearchResults(input ? input.value : '');
    setTimeout(() => {
      if (input) input.focus();
    }, 60);
  }

  function closeGlobalSearch() {
    const overlay = document.getElementById('globalSearchOverlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    document.body.classList.remove('modal-open');
  }

  function applyQueryToCurrentPage(query) {
    const clean = String(query || '').trim();
    const homeInput = document.getElementById('catalogSearchInput');
    const shopInput = document.getElementById('shopSearchInput');

    if (homeInput) {
      homeInput.value = clean;
      homeInput.dispatchEvent(new Event('input', { bubbles: true }));
      closeGlobalSearch();
      const catalog = document.getElementById('catalog');
      if (catalog && getComputedStyle(catalog).display !== 'none') {
        catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.location.href = `shop.html?search=${encodeURIComponent(clean)}`;
      }
      return;
    }

    if (shopInput) {
      shopInput.value = clean;
      shopInput.dispatchEvent(new Event('input', { bubbles: true }));
      closeGlobalSearch();
      const target = document.querySelector('.shop-toolbar') || document.getElementById('shopProductsGrid');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    window.location.href = `shop.html?search=${encodeURIComponent(clean)}`;
  }

  function renderGlobalSearchResults(rawQuery) {
    const resultsEl = document.getElementById('globalSearchResults');
    const countLabel = document.getElementById('globalSearchCountLabel');
    const viewAllBtn = document.getElementById('globalSearchViewAllBtn');
    const clearBtn = document.getElementById('globalSearchClearBtn');
    if (!resultsEl) return;

    const q = String(rawQuery || '').trim();
    if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';

    const products = getCatalogProducts();
    const matches = q
      ? products.filter(p => matchesProductQuery(p, q))
      : products.filter(p => p.featured).slice(0, 6);

    if (countLabel) {
      countLabel.textContent = q
        ? `${matches.length} matching creation${matches.length === 1 ? '' : 's'} for "${q}"`
        : 'Popular Festive Creations';
    }

    if (viewAllBtn) {
      viewAllBtn.style.display = q && matches.length > 0 ? 'inline-flex' : 'none';
      viewAllBtn.textContent = `Show All ${matches.length} Results in Collection →`;
    }

    if (matches.length === 0) {
      resultsEl.innerHTML = `
        <div class="global-search-empty">
          <p>No garments matched "<strong>${escapeHTML(q)}</strong>".</p>
          <p class="global-search-empty-sub">Try searching colors (Rani Pink, Emerald), fabrics (Chanderi, Cotton), occasions (Sangeet, Diwali), or "Flat 999".</p>
        </div>
      `;
      return;
    }

    const preview = matches.slice(0, 6);
    resultsEl.innerHTML = preview.map(item => {
      const img = Array.isArray(item.images) && item.images[0] ? item.images[0] : '';
      return `
        <div class="global-search-item" data-search-product-id="${escapeHTML(item.id)}" tabindex="0" role="button">
          <img src="${escapeHTML(img)}" alt="${escapeHTML(item.name)}" class="global-search-thumb" />
          <div class="global-search-item-info">
            <div class="global-search-item-title">${escapeHTML(item.name)}</div>
            <div class="global-search-item-meta">${escapeHTML(item.fabricLabel || item.category)} • ${escapeHTML(item.occasionLabel || 'Festive')}</div>
            <div class="global-search-item-price">${escapeHTML(formatSearchPrice(item.price))}</div>
          </div>
        </div>
      `;
    }).join('');

    resultsEl.querySelectorAll('[data-search-product-id]').forEach(card => {
      const openItem = () => {
        const id = card.dataset.searchProductId;
        closeGlobalSearch();
        if (typeof openProductModal === 'function') {
          openProductModal(id);
        } else if (typeof openQuickViewModal === 'function') {
          openQuickViewModal(id);
        } else {
          window.location.href = `shop.html?search=${encodeURIComponent(q)}`;
        }
      };
      card.addEventListener('click', openItem);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openItem();
        }
      });
    });
  }

  function initGlobalSearchUI() {
    const triggers = [
      document.getElementById('searchTriggerBtn'),
      document.getElementById('headerSearchBtn')
    ].filter(Boolean);

    triggers.forEach(btn => {
      // Remove legacy inline onclick if present and attach clean modal trigger
      btn.removeAttribute('onclick');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openGlobalSearch();
      });
    });

    const overlay = document.getElementById('globalSearchOverlay');
    const closeBtn = document.getElementById('globalSearchCloseBtn');
    const clearBtn = document.getElementById('globalSearchClearBtn');
    const input = document.getElementById('globalSearchInput');
    const form = document.getElementById('globalSearchForm');
    const viewAllBtn = document.getElementById('globalSearchViewAllBtn');

    if (closeBtn) closeBtn.addEventListener('click', closeGlobalSearch);

    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeGlobalSearch();
      });
    }

    if (input) {
      input.addEventListener('input', () => {
        renderGlobalSearchResults(input.value);
      });
    }

    if (clearBtn && input) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        renderGlobalSearchResults('');
        input.focus();
      });
    }

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        applyQueryToCurrentPage(input.value);
      });
    }

    if (viewAllBtn && input) {
      viewAllBtn.addEventListener('click', () => {
        applyQueryToCurrentPage(input.value);
      });
    }

    document.querySelectorAll('.global-search-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const q = chip.dataset.searchTerm || chip.textContent.trim();
        if (input) {
          input.value = q;
          renderGlobalSearchResults(q);
          input.focus();
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && overlay.classList.contains('active')) {
        closeGlobalSearch();
      }
    });
  }

  window.VikamourSearch = {
    matches: matchesProductQuery,
    open: openGlobalSearch,
    close: closeGlobalSearch
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalSearchUI);
  } else {
    initGlobalSearchUI();
  }
})();
