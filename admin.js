/**
 * VIKAMOUR Atelier - Admin Studio Controller
 * Handles Admin Authentication Gate, Website Section & Image Studio,
 * Media Library Uploads, Product Catalog CRUD, Orders, and Password Management.
 */

(function () {
  'use strict';

  const ADMIN_STATE = {
    session: null,
    sections: {},
    activeSectionKey: 'hero_banner',
    products: [],
    mediaFiles: [],
    orders: [],
    subscribers: []
  };

  // ---------------------------------------------------------------------------
  // Security & UI Helpers
  // ---------------------------------------------------------------------------
  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-item ${type}`;
    toast.textContent = String(message);
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }
  window.showToast = showToast;

  function safeImagePreviewUrl(url) {
    if (window.VikamourCMS && window.VikamourCMS.isSafeUrl(url, true)) {
      return url.trim();
    }
    return '';
  }

  // ---------------------------------------------------------------------------
  // 1. Authentication Gate & Session Lifecycle
  // ---------------------------------------------------------------------------
  async function verifyAdminSession() {
    if (!window.VikamourSupabase) return;

    const gate = document.getElementById('adminLoginGate');
    const workspace = document.getElementById('adminWorkspace');
    const gateAlert = document.getElementById('adminGateAlert');
    const switchBtn = document.getElementById('adminGateSignOutNonAdminBtn');
    const signedEmailEl = document.getElementById('adminSignedInEmail');
    const backendBadge = document.getElementById('adminSupabaseBadge');

    const isConfigured = window.VikamourSupabase.isConfigured();
    if (backendBadge) {
      backendBadge.textContent = isConfigured ? 'Supabase Cloud Connected' : 'Offline Mode';
      backendBadge.className = `status-value ${isConfigured ? 'online' : 'offline'}`;
    }

    const session = await window.VikamourSupabase.getSession();
    ADMIN_STATE.session = session;

    const user = session && session.user ? session.user : null;
    const isAdmin = window.VikamourSupabase.isAdminUser(user);

    if (isAdmin) {
      if (gate) gate.style.display = 'none';
      if (workspace) workspace.style.display = 'block';
      if (signedEmailEl) signedEmailEl.textContent = user.email;
      await loadAllAdminData();
    } else {
      if (gate) gate.style.display = 'flex';
      if (workspace) workspace.style.display = 'none';

      if (user) {
        if (gateAlert) {
          gateAlert.style.display = 'block';
          gateAlert.textContent = `Signed in as ${user.email}, which does not have Administrator privileges. Switch to an Admin account.`;
        }
        if (switchBtn) switchBtn.style.display = 'inline-block';
      } else {
        if (gateAlert) gateAlert.style.display = 'none';
        if (switchBtn) switchBtn.style.display = 'none';
      }
    }
  }

  function setupAuthEvents() {
    const loginForm = document.getElementById('adminGateLoginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const identifier = document.getElementById('adminLoginId')?.value.trim();
        const password = document.getElementById('adminLoginPassword')?.value;
        const submitBtn = document.getElementById('adminGateSubmitBtn');
        const gateAlert = document.getElementById('adminGateAlert');
        if (!identifier || !password) return;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Verifying Admin Credentials...';
        }
        if (gateAlert) gateAlert.style.display = 'none';

        const res = await window.VikamourSupabase.signIn(identifier, password);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign In to Admin Panel →';
        }

        if (!res.success) {
          if (gateAlert) {
            gateAlert.style.display = 'block';
            gateAlert.textContent = res.message || 'Invalid Admin ID or password.';
          }
          showToast(res.message || 'Authentication failed', 'error');
          return;
        }

        if (!res.isAdmin) {
          if (gateAlert) {
            gateAlert.style.display = 'block';
            gateAlert.textContent = 'This account does not have Administrator role privileges.';
          }
          showToast('Administrator privileges required.', 'error');
          return;
        }

        showToast('Welcome to Vikamour Admin Studio!', 'success');
        await verifyAdminSession();
      });
    }

    const switchBtn = document.getElementById('adminGateSignOutNonAdminBtn');
    if (switchBtn) {
      switchBtn.addEventListener('click', async () => {
        await window.VikamourSupabase.signOut();
        showToast('Signed out. Enter Admin credentials.', 'info');
        await verifyAdminSession();
      });
    }

    const signOutBtn = document.getElementById('adminSignOutBtn');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', async () => {
        await window.VikamourSupabase.signOut();
        showToast('Signed out of Admin Studio.', 'info');
        await verifyAdminSession();
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Navigation Tabs
  // ---------------------------------------------------------------------------
  function setupTabs() {
    document.querySelectorAll('.admin-nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.adminTab;
        document.querySelectorAll('.admin-nav-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
        const panel = document.getElementById(`panel-${target}`);
        if (panel) panel.classList.add('active');

        if (target === 'media') loadMediaLibrary();
        if (target === 'orders') loadOrdersAndSubscribers();
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Initial Data Loading
  // ---------------------------------------------------------------------------
  async function loadAllAdminData() {
    await Promise.all([
      loadSectionsData(),
      loadProductsData(),
      loadMediaLibrary(),
      loadOrdersAndSubscribers()
    ]);
  }

  async function loadSectionsData() {
    const defaults = window.VikamourCMS ? window.VikamourCMS.defaults : {};
    const res = await window.VikamourSupabase.fetchSiteSettings();
    if (res && res.success && res.data) {
      ADMIN_STATE.sections = window.VikamourCMS.mergeSections(res.data);
    } else {
      ADMIN_STATE.sections = JSON.parse(JSON.stringify(defaults));
    }
    renderSectionPicker();
    renderSectionEditor(ADMIN_STATE.activeSectionKey);
  }

  // ---------------------------------------------------------------------------
  // 4. Sections & Hero Studio
  // ---------------------------------------------------------------------------
  function renderSectionPicker() {
    const picker = document.getElementById('adminSectionPicker');
    if (!picker) return;

    const list = Object.values(ADMIN_STATE.sections)
      .filter(sec => sec.key !== 'announcement_bar')
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    picker.innerHTML = list.map(sec => `
      <button type="button" class="section-picker-item ${sec.key === ADMIN_STATE.activeSectionKey ? 'active' : ''}" data-section-key="${escapeHTML(sec.key)}">
        <div class="picker-item-top">
          <span class="picker-item-title">${escapeHTML(sec.title)}</span>
          <span class="picker-status-badge ${sec.visible !== false ? 'on' : 'off'}">
            ${sec.visible !== false ? 'Visible' : 'Hidden'}
          </span>
        </div>
        <div class="picker-item-key">${escapeHTML(sec.key)}</div>
      </button>
    `).join('');

    picker.querySelectorAll('.section-picker-item').forEach(btn => {
      btn.addEventListener('click', () => {
        ADMIN_STATE.activeSectionKey = btn.dataset.sectionKey;
        renderSectionPicker();
        renderSectionEditor(ADMIN_STATE.activeSectionKey);
      });
    });
  }

  function imageFieldHtml(fieldId, label, currentVal, folder = 'sections') {
    const safeUrl = safeImagePreviewUrl(currentVal);
    return `
      <div class="admin-image-field-box">
        <label class="admin-label" for="${escapeHTML(fieldId)}">${escapeHTML(label)}</label>
        <div class="admin-image-editor-row">
          <div class="admin-image-thumb-box">
            ${safeUrl ? `<img src="${escapeHTML(safeUrl)}" alt="Preview" id="${escapeHTML(fieldId)}__preview" />` : `<div class="no-img-placeholder">No Image</div>`}
          </div>
          <div class="admin-image-controls">
            <input type="url" id="${escapeHTML(fieldId)}" class="admin-input admin-url-live-input" data-preview-id="${escapeHTML(fieldId)}__preview" value="${escapeHTML(currentVal || '')}" placeholder="https://..." />
            <div class="upload-inline-bar">
              <label class="btn btn-outline btn-sm admin-upload-label">
                <span>Upload Photo</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="admin-hidden-file-input" data-target-input="${escapeHTML(fieldId)}" data-upload-folder="${escapeHTML(folder)}" />
              </label>
              <span class="admin-upload-spinner" id="${escapeHTML(fieldId)}__status"></span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSectionEditor(sectionKey) {
    const editor = document.getElementById('adminSectionEditor');
    const sec = ADMIN_STATE.sections[sectionKey];
    if (!editor || !sec) return;

    const c = sec.content || {};
    let fieldsHtml = '';

    if (sectionKey === 'announcement_bar') {
      fieldsHtml = `
        <div class="admin-form-field">
          <label class="admin-label" for="cms_shippingText">Shipping Banner Text</label>
          <input type="text" id="cms_shippingText" class="admin-input" value="${escapeHTML(c.shippingText)}" />
        </div>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_promoBadge">Promo Code Pill</label>
            <input type="text" id="cms_promoBadge" class="admin-input" value="${escapeHTML(c.promoBadge)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_promoText">Promo Description</label>
            <input type="text" id="cms_promoText" class="admin-input" value="${escapeHTML(c.promoText)}" />
          </div>
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_returnsText">Returns Guarantee Text</label>
          <input type="text" id="cms_returnsText" class="admin-input" value="${escapeHTML(c.returnsText)}" />
        </div>
      `;
    } else if (sectionKey === 'hero_banner') {
      fieldsHtml = `
        ${imageFieldHtml('cms_modelImage', 'Hero Model Portrait Image', c.modelImage, 'sections')}
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_headline">Main Center Headline</label>
            <input type="text" id="cms_headline" class="admin-input" value="${escapeHTML(c.headline)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_subheadline">Script Sub-headline</label>
            <input type="text" id="cms_subheadline" class="admin-input" value="${escapeHTML(c.subheadline)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_bagBrandText">Shopping Bag Brand Text</label>
            <input type="text" id="cms_bagBrandText" class="admin-input" value="${escapeHTML(c.bagBrandText)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_bagTagline">Shopping Bag Tagline</label>
            <input type="text" id="cms_bagTagline" class="admin-input" value="${escapeHTML(c.bagTagline)}" />
          </div>
        </div>

        <hr class="admin-divider" />
        <div class="admin-sub-heading-row">
          <h4>Right Sale Billboard Box</h4>
          <label class="admin-checkbox-label">
            <input type="checkbox" id="cms_billboardVisible" ${c.billboardVisible !== false ? 'checked' : ''} />
            <span>Show Sale Billboard</span>
          </label>
        </div>

        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardBrand">Billboard Brand Name</label>
            <input type="text" id="cms_billboardBrand" class="admin-input" value="${escapeHTML(c.billboardBrand)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardBig">Top Display Word (e.g. BIG)</label>
            <input type="text" id="cms_billboardBig" class="admin-input" value="${escapeHTML(c.billboardBig)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardSeason">Season Subtitle</label>
            <input type="text" id="cms_billboardSeason" class="admin-input" value="${escapeHTML(c.billboardSeason)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardSale">Sale Word</label>
            <input type="text" id="cms_billboardSale" class="admin-input" value="${escapeHTML(c.billboardSale)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardPrice">Offer Price Highlight</label>
            <input type="text" id="cms_billboardPrice" class="admin-input" value="${escapeHTML(c.billboardPrice)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_billboardUrl">Billboard Click Destination URL</label>
            <input type="text" id="cms_billboardUrl" class="admin-input" value="${escapeHTML(c.billboardUrl)}" />
          </div>
        </div>
      `;
    } else if (sectionKey === 'trust_bar') {
      const items = Array.isArray(c.items) ? c.items : [];
      fieldsHtml = items.map((it, idx) => `
        <div class="admin-nested-card">
          <h5>Trust Pillar #${idx + 1}</h5>
          <div class="admin-form-grid">
            <div class="admin-form-field">
              <label class="admin-label" for="cms_trust_title_${idx}">Title</label>
              <input type="text" id="cms_trust_title_${idx}" class="admin-input" value="${escapeHTML(it.title)}" />
            </div>
            <div class="admin-form-field">
              <label class="admin-label" for="cms_trust_desc_${idx}">Description</label>
              <input type="text" id="cms_trust_desc_${idx}" class="admin-input" value="${escapeHTML(it.description)}" />
            </div>
          </div>
        </div>
      `).join('');
    } else if (sectionKey === 'categories_section') {
      const cards = Array.isArray(c.cards) ? c.cards : [];
      fieldsHtml = `
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_cat_kicker">Section Kicker</label>
            <input type="text" id="cms_cat_kicker" class="admin-input" value="${escapeHTML(c.kicker)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_cat_heading">Section Heading</label>
            <input type="text" id="cms_cat_heading" class="admin-input" value="${escapeHTML(c.heading)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_cat_seasonLabel">Right Season Label</label>
            <input type="text" id="cms_cat_seasonLabel" class="admin-input" value="${escapeHTML(c.seasonLabel)}" />
          </div>
        </div>
        <hr class="admin-divider" />
        ${cards.map((card, idx) => `
          <div class="admin-nested-card">
            <h5>Category Card #${idx + 1}</h5>
            ${imageFieldHtml(`cms_cat_card_img_${idx}`, `Card ${idx + 1} Photo`, card.image, 'sections')}
            <div class="admin-form-grid">
              <div class="admin-form-field">
                <label class="admin-label" for="cms_cat_card_count_${idx}">Top Tag</label>
                <input type="text" id="cms_cat_card_count_${idx}" class="admin-input" value="${escapeHTML(card.countLabel)}" />
              </div>
              <div class="admin-form-field">
                <label class="admin-label" for="cms_cat_card_title_${idx}">Category Title</label>
                <input type="text" id="cms_cat_card_title_${idx}" class="admin-input" value="${escapeHTML(card.title)}" />
              </div>
              <div class="admin-form-field">
                <label class="admin-label" for="cms_cat_card_cta_${idx}">Link Text</label>
                <input type="text" id="cms_cat_card_cta_${idx}" class="admin-input" value="${escapeHTML(card.cta)}" />
              </div>
              <div class="admin-form-field">
                <label class="admin-label" for="cms_cat_card_url_${idx}">Destination URL</label>
                <input type="text" id="cms_cat_card_url_${idx}" class="admin-input" value="${escapeHTML(card.url)}" />
              </div>
            </div>
          </div>
        `).join('')}
      `;
    } else if (sectionKey === 'catalog_section') {
      fieldsHtml = `
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_catalog_kicker">Catalog Kicker</label>
            <input type="text" id="cms_catalog_kicker" class="admin-input" value="${escapeHTML(c.kicker)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_catalog_heading">Catalog Heading</label>
            <input type="text" id="cms_catalog_heading" class="admin-input" value="${escapeHTML(c.heading)}" />
          </div>
        </div>
      `;
    } else if (sectionKey === 'editorial_lookbook') {
      fieldsHtml = `
        ${imageFieldHtml('cms_lookbook_image', 'Lookbook Feature Image', c.image, 'lookbook')}
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_lookbook_badge">Image Overlay Badge</label>
            <input type="text" id="cms_lookbook_badge" class="admin-input" value="${escapeHTML(c.badgeText)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_lookbook_season">Season Tag</label>
            <input type="text" id="cms_lookbook_season" class="admin-input" value="${escapeHTML(c.seasonLabel)}" />
          </div>
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_lookbook_title">Editorial Title</label>
          <input type="text" id="cms_lookbook_title" class="admin-input" value="${escapeHTML(c.title)}" />
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_lookbook_desc">Story Copy</label>
          <textarea id="cms_lookbook_desc" class="admin-textarea" rows="4">${escapeHTML(c.description)}</textarea>
        </div>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_lookbook_ctaText">Button Label</label>
            <input type="text" id="cms_lookbook_ctaText" class="admin-input" value="${escapeHTML(c.ctaText)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_lookbook_ctaUrl">Button Link</label>
            <input type="text" id="cms_lookbook_ctaUrl" class="admin-input" value="${escapeHTML(c.ctaUrl)}" />
          </div>
        </div>
      `;
    } else if (sectionKey === 'reviews_section') {
      const reviews = Array.isArray(c.reviews) ? c.reviews : [];
      fieldsHtml = `
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_rev_kicker">Section Kicker</label>
            <input type="text" id="cms_rev_kicker" class="admin-input" value="${escapeHTML(c.kicker)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_rev_heading">Section Heading</label>
            <input type="text" id="cms_rev_heading" class="admin-input" value="${escapeHTML(c.heading)}" />
          </div>
        </div>
        ${reviews.map((rev, idx) => `
          <div class="admin-nested-card">
            <h5>Customer Review #${idx + 1}</h5>
            <div class="admin-form-grid">
              <div class="admin-form-field">
                <label class="admin-label" for="cms_rev_author_${idx}">Author Name</label>
                <input type="text" id="cms_rev_author_${idx}" class="admin-input" value="${escapeHTML(rev.authorName)}" />
              </div>
              <div class="admin-form-field">
                <label class="admin-label" for="cms_rev_meta_${idx}">Location / Subtitle</label>
                <input type="text" id="cms_rev_meta_${idx}" class="admin-input" value="${escapeHTML(rev.authorMeta)}" />
              </div>
              <div class="admin-form-field admin-col-span-2">
                <label class="admin-label" for="cms_rev_quote_${idx}">Headline Quote</label>
                <input type="text" id="cms_rev_quote_${idx}" class="admin-input" value="${escapeHTML(rev.quoteTitle)}" />
              </div>
              <div class="admin-form-field admin-col-span-2">
                <label class="admin-label" for="cms_rev_body_${idx}">Review Message</label>
                <textarea id="cms_rev_body_${idx}" class="admin-textarea" rows="2">${escapeHTML(rev.body)}</textarea>
              </div>
            </div>
          </div>
        `).join('')}
      `;
    } else if (sectionKey === 'newsletter_section') {
      fieldsHtml = `
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label class="admin-label" for="cms_news_kicker">Kicker</label>
            <input type="text" id="cms_news_kicker" class="admin-input" value="${escapeHTML(c.kicker)}" />
          </div>
          <div class="admin-form-field">
            <label class="admin-label" for="cms_news_button">Button Label</label>
            <input type="text" id="cms_news_button" class="admin-input" value="${escapeHTML(c.buttonText)}" />
          </div>
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_news_title">Headline</label>
          <input type="text" id="cms_news_title" class="admin-input" value="${escapeHTML(c.title)}" />
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_news_desc">Description</label>
          <textarea id="cms_news_desc" class="admin-textarea" rows="3">${escapeHTML(c.description)}</textarea>
        </div>
      `;
    } else if (sectionKey === 'shop_hero') {
      fieldsHtml = `
        <div class="admin-form-field">
          <label class="admin-label" for="cms_shop_title">Shop Collection Page Headline</label>
          <input type="text" id="cms_shop_title" class="admin-input" value="${escapeHTML(c.title)}" />
        </div>
        <div class="admin-form-field">
          <label class="admin-label" for="cms_shop_subtitle">Shop Collection Subtitle</label>
          <textarea id="cms_shop_subtitle" class="admin-textarea" rows="3">${escapeHTML(c.subtitle)}</textarea>
        </div>
      `;
    }

    editor.innerHTML = `
      <div class="admin-card">
        <div class="admin-editor-header">
          <div>
            <h3 class="admin-card-title" style="margin:0;">${escapeHTML(sec.title)}</h3>
            <span class="admin-key-pill">Section Key: ${escapeHTML(sec.key)}</span>
          </div>
          <label class="admin-toggle-switch">
            <input type="checkbox" id="cms_section_visible" ${sec.visible !== false ? 'checked' : ''} />
            <span>Visible on Storefront</span>
          </label>
        </div>

        <form id="adminSectionForm" class="admin-section-form">
          ${fieldsHtml}

          <div class="admin-editor-footer">
            <button type="button" class="btn btn-outline btn-sm" id="cmsResetSectionBtn">Reset to Default</button>
            <button type="submit" class="btn btn-primary" id="cmsSaveSectionBtn">Save &amp; Publish Section &rarr;</button>
          </div>
        </form>
      </div>
    `;

    bindEditorInteractions(sectionKey);
  }

  function bindEditorInteractions(sectionKey) {
    // Live URL preview update
    document.querySelectorAll('.admin-url-live-input').forEach(inp => {
      inp.addEventListener('input', () => {
        const preview = document.getElementById(inp.dataset.previewId);
        const safe = safeImagePreviewUrl(inp.value);
        if (preview && safe) preview.src = safe;
      });
    });

    // Direct image upload inside section forms
    document.querySelectorAll('.admin-hidden-file-input').forEach(fileInp => {
      fileInp.addEventListener('change', async () => {
        const file = fileInp.files && fileInp.files[0];
        if (!file) return;
        const targetId = fileInp.dataset.targetInput;
        const folder = fileInp.dataset.uploadFolder || 'sections';
        const statusEl = document.getElementById(`${targetId}__status`);
        if (statusEl) statusEl.textContent = 'Uploading...';

        const upRes = await window.VikamourSupabase.uploadSiteMedia(file, folder);
        if (upRes.success) {
          const urlInput = document.getElementById(targetId);
          const preview = document.getElementById(`${targetId}__preview`);
          if (urlInput) urlInput.value = upRes.publicUrl;
          if (preview) preview.src = upRes.publicUrl;
          if (statusEl) statusEl.textContent = 'Uploaded!';
          showToast('Image uploaded! Click "Save & Publish Section" to apply.', 'success');
        } else {
          if (statusEl) statusEl.textContent = 'Upload failed';
          showToast(upRes.message || 'Image upload failed', 'error');
        }
      });
    });

    // Save section form submit
    const form = document.getElementById('adminSectionForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveActiveSection(sectionKey);
      });
    }

    // Reset button
    const resetBtn = document.getElementById('cmsResetSectionBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const def = window.VikamourCMS && window.VikamourCMS.defaults[sectionKey];
        if (!def) return;
        ADMIN_STATE.sections[sectionKey] = JSON.parse(JSON.stringify(def));
        renderSectionEditor(sectionKey);
        await saveCurrentSectionObject(ADMIN_STATE.sections[sectionKey]);
      });
    }
  }

  function readInput(id, fallback = '') {
    const el = document.getElementById(id);
    return el ? el.value.trim() : fallback;
  }

  async function saveActiveSection(sectionKey) {
    const sec = JSON.parse(JSON.stringify(ADMIN_STATE.sections[sectionKey]));
    sec.visible = Boolean(document.getElementById('cms_section_visible')?.checked);
    const c = sec.content || {};

    if (sectionKey === 'announcement_bar') {
      c.shippingText = readInput('cms_shippingText', c.shippingText);
      c.promoBadge = readInput('cms_promoBadge', c.promoBadge);
      c.promoText = readInput('cms_promoText', c.promoText);
      c.returnsText = readInput('cms_returnsText', c.returnsText);
    } else if (sectionKey === 'hero_banner') {
      c.modelImage = readInput('cms_modelImage', c.modelImage);
      c.headline = readInput('cms_headline', c.headline);
      c.subheadline = readInput('cms_subheadline', c.subheadline);
      c.bagBrandText = readInput('cms_bagBrandText', c.bagBrandText);
      c.bagTagline = readInput('cms_bagTagline', c.bagTagline);
      c.billboardVisible = Boolean(document.getElementById('cms_billboardVisible')?.checked);
      c.billboardBrand = readInput('cms_billboardBrand', c.billboardBrand);
      c.billboardBig = readInput('cms_billboardBig', c.billboardBig);
      c.billboardSeason = readInput('cms_billboardSeason', c.billboardSeason);
      c.billboardSale = readInput('cms_billboardSale', c.billboardSale);
      c.billboardPrice = readInput('cms_billboardPrice', c.billboardPrice);
      c.billboardUrl = readInput('cms_billboardUrl', c.billboardUrl);
    } else if (sectionKey === 'trust_bar') {
      c.items = (c.items || []).map((it, idx) => ({
        title: readInput(`cms_trust_title_${idx}`, it.title),
        description: readInput(`cms_trust_desc_${idx}`, it.description)
      }));
    } else if (sectionKey === 'categories_section') {
      c.kicker = readInput('cms_cat_kicker', c.kicker);
      c.heading = readInput('cms_cat_heading', c.heading);
      c.seasonLabel = readInput('cms_cat_seasonLabel', c.seasonLabel);
      c.cards = (c.cards || []).map((card, idx) => ({
        ...card,
        image: readInput(`cms_cat_card_img_${idx}`, card.image),
        countLabel: readInput(`cms_cat_card_count_${idx}`, card.countLabel),
        title: readInput(`cms_cat_card_title_${idx}`, card.title),
        cta: readInput(`cms_cat_card_cta_${idx}`, card.cta),
        url: readInput(`cms_cat_card_url_${idx}`, card.url)
      }));
    } else if (sectionKey === 'catalog_section') {
      c.kicker = readInput('cms_catalog_kicker', c.kicker);
      c.heading = readInput('cms_catalog_heading', c.heading);
    } else if (sectionKey === 'editorial_lookbook') {
      c.image = readInput('cms_lookbook_image', c.image);
      c.badgeText = readInput('cms_lookbook_badge', c.badgeText);
      c.seasonLabel = readInput('cms_lookbook_season', c.seasonLabel);
      c.title = readInput('cms_lookbook_title', c.title);
      c.description = readInput('cms_lookbook_desc', c.description);
      c.ctaText = readInput('cms_lookbook_ctaText', c.ctaText);
      c.ctaUrl = readInput('cms_lookbook_ctaUrl', c.ctaUrl);
    } else if (sectionKey === 'reviews_section') {
      c.kicker = readInput('cms_rev_kicker', c.kicker);
      c.heading = readInput('cms_rev_heading', c.heading);
      c.reviews = (c.reviews || []).map((rev, idx) => {
        const name = readInput(`cms_rev_author_${idx}`, rev.authorName);
        const initials = name.split(/\s+/).map(w => w[0] || '').join('').toUpperCase().slice(0, 2) || rev.initials;
        return {
          ...rev,
          authorName: name,
          initials,
          authorMeta: readInput(`cms_rev_meta_${idx}`, rev.authorMeta),
          quoteTitle: readInput(`cms_rev_quote_${idx}`, rev.quoteTitle),
          body: readInput(`cms_rev_body_${idx}`, rev.body)
        };
      });
    } else if (sectionKey === 'newsletter_section') {
      c.kicker = readInput('cms_news_kicker', c.kicker);
      c.buttonText = readInput('cms_news_button', c.buttonText);
      c.title = readInput('cms_news_title', c.title);
      c.description = readInput('cms_news_desc', c.description);
    } else if (sectionKey === 'shop_hero') {
      c.title = readInput('cms_shop_title', c.title);
      c.subtitle = readInput('cms_shop_subtitle', c.subtitle);
    }

    sec.content = c;
    await saveCurrentSectionObject(sec);
  }

  async function saveCurrentSectionObject(sec) {
    const saveBtn = document.getElementById('cmsSaveSectionBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Publishing...';
    }

    const res = await window.VikamourSupabase.upsertSiteSetting(
      sec.key,
      sec.title,
      sec.visible,
      sec.sort_order,
      sec.content
    );

    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save & Publish Section →';
    }

    if (res.success) {
      ADMIN_STATE.sections[sec.key] = sec;
      try {
        localStorage.setItem(window.VikamourCMS.cacheKey, JSON.stringify(ADMIN_STATE.sections));
      } catch (e) {}
      renderSectionPicker();
      showToast(`"${sec.title}" published live to website!`, 'success');
    } else {
      showToast(res.message || 'Failed to save section', 'error');
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Images & Media Library
  // ---------------------------------------------------------------------------
  async function loadMediaLibrary() {
    const grid = document.getElementById('adminMediaGrid');
    if (!grid) return;

    const res = await window.VikamourSupabase.listSiteMedia();
    ADMIN_STATE.mediaFiles = (res && res.files) || [];

    // Also include active storefront section images as quick cards
    const activeRefs = [];
    const heroImg = ADMIN_STATE.sections.hero_banner?.content?.modelImage;
    if (heroImg) activeRefs.push({ label: 'Hero Model Image', url: heroImg, isBucket: false });
    const lookbookImg = ADMIN_STATE.sections.editorial_lookbook?.content?.image;
    if (lookbookImg) activeRefs.push({ label: 'Editorial Lookbook', url: lookbookImg, isBucket: false });
    (ADMIN_STATE.sections.categories_section?.content?.cards || []).forEach((c, idx) => {
      if (c.image) activeRefs.push({ label: `Category ${idx + 1}: ${c.title}`, url: c.image, isBucket: false });
    });

    const bucketCards = ADMIN_STATE.mediaFiles.map(f => ({
      label: f.name,
      sub: `Bucket: ${f.folder}`,
      url: f.publicUrl,
      path: f.path,
      isBucket: true
    }));

    const combined = [...bucketCards, ...activeRefs];
    if (combined.length === 0) {
      grid.innerHTML = '<p style="color:var(--color-muted); font-size:0.85rem;">No images uploaded yet. Upload your first photo above!</p>';
      return;
    }

    grid.innerHTML = combined.map((item, idx) => `
      <div class="media-asset-card">
        <div class="media-asset-img-wrap">
          <img src="${escapeHTML(safeImagePreviewUrl(item.url))}" alt="${escapeHTML(item.label)}" />
        </div>
        <div class="media-asset-info">
          <div class="media-asset-name" title="${escapeHTML(item.label)}">${escapeHTML(item.label)}</div>
          <div class="media-asset-sub">${escapeHTML(item.sub || 'Active Storefront Slot')}</div>
          <div class="media-asset-actions">
            <button type="button" class="btn btn-outline btn-sm copy-media-url-btn" data-url="${escapeHTML(item.url)}">Copy URL</button>
            ${item.isBucket ? `<button type="button" class="btn btn-outline btn-sm delete-media-btn" style="color:#DC2626; border-color:#FECACA;" data-path="${escapeHTML(item.path)}" data-idx="${idx}">Delete</button>` : ''}
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('.copy-media-url-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(btn.dataset.url);
        showToast('Image URL copied to clipboard!', 'success');
      });
    });

    grid.querySelectorAll('.delete-media-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const resDel = await window.VikamourSupabase.deleteSiteMedia(btn.dataset.path);
        if (resDel.success) {
          showToast('Image deleted from storage.', 'info');
          loadMediaLibrary();
        } else {
          showToast(resDel.message || 'Could not delete image', 'error');
        }
      });
    });
  }

  function setupMediaLibraryEvents() {
    const uploadBtn = document.getElementById('mediaLibraryUploadBtn');
    const fileInput = document.getElementById('mediaLibraryFileInput');
    const refreshBtn = document.getElementById('refreshMediaBtn');

    if (uploadBtn && fileInput) {
      uploadBtn.addEventListener('click', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
          showToast('Please select an image file first.', 'error');
          return;
        }
        const folder = document.getElementById('mediaUploadFolder')?.value || 'sections';
        uploadBtn.disabled = true;
        uploadBtn.textContent = 'Uploading...';
        const res = await window.VikamourSupabase.uploadSiteMedia(file, folder);
        uploadBtn.disabled = false;
        uploadBtn.textContent = 'Upload Image ↑';

        if (res.success) {
          fileInput.value = '';
          showToast('Image uploaded to Supabase Media Bucket!', 'success');
          loadMediaLibrary();
        } else {
          showToast(res.message || 'Upload failed', 'error');
        }
      });
    }

    if (refreshBtn) refreshBtn.addEventListener('click', loadMediaLibrary);
  }

  // ---------------------------------------------------------------------------
  // 6. Products & Catalog CRUD
  // ---------------------------------------------------------------------------
  async function loadProductsData() {
    const res = await window.VikamourSupabase.fetchProducts();
    ADMIN_STATE.products = (res && res.data) || [...VIKAMOUR_PRODUCTS];
    renderProductsTable('');
  }

  function renderProductsTable(searchTerm = '') {
    const tbody = document.getElementById('adminProductsTableBody');
    const countPill = document.getElementById('adminProductCountPill');
    if (!tbody) return;

    const q = searchTerm.trim().toLowerCase();
    const list = ADMIN_STATE.products.filter(p =>
      !q ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );

    if (countPill) countPill.textContent = `${list.length} products`;

    tbody.innerHTML = list.map(p => `
      <tr>
        <td>
          <img src="${escapeHTML(safeImagePreviewUrl(p.images && p.images[0]))}" alt="${escapeHTML(p.name)}" class="admin-table-thumb" />
        </td>
        <td>
          <div class="admin-table-title">${escapeHTML(p.name)}</div>
          <div class="admin-table-sub">${escapeHTML(p.id)}</div>
        </td>
        <td><span class="admin-cat-chip">${escapeHTML(p.category)}</span></td>
        <td><strong>₹ ${Number(p.price).toLocaleString('en-IN')}</strong></td>
        <td>${escapeHTML(p.stock ?? 20)}</td>
        <td>
          ${p.isSale999 ? '<span class="admin-badge-sale">₹999 Deal</span>' : ''}
          ${p.featured ? '<span class="admin-badge-feat">Featured</span>' : ''}
        </td>
        <td>
          <div class="admin-row-actions">
            <button type="button" class="btn btn-outline btn-sm edit-product-btn" data-id="${escapeHTML(p.id)}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm delete-product-btn" style="color:#DC2626; border-color:#FECACA;" data-id="${escapeHTML(p.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.edit-product-btn').forEach(btn => {
      btn.addEventListener('click', () => openProductEditor(btn.dataset.id));
    });

    tbody.querySelectorAll('.delete-product-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        if (!window.confirm(`Delete product "${id}" from catalog?`)) return;
        const delRes = await window.VikamourSupabase.deleteProduct(id);
        if (delRes.success) {
          showToast('Product deleted from database.', 'info');
          loadProductsData();
        } else {
          showToast(delRes.message || 'Delete failed', 'error');
        }
      });
    });
  }

  function openProductEditor(productId = null) {
    const card = document.getElementById('adminProductEditorCard');
    const heading = document.getElementById('productEditorHeading');
    if (!card) return;

    const existing = productId ? ADMIN_STATE.products.find(p => p.id === productId) : null;
    if (heading) heading.textContent = existing ? `Edit Product: ${existing.name}` : 'Create New Garment Product';

    document.getElementById('prodId').value = existing ? existing.id : `vk-custom-${Date.now().toString().slice(-5)}`;
    document.getElementById('prodId').readOnly = Boolean(existing);
    document.getElementById('prodName').value = existing ? existing.name : '';
    document.getElementById('prodSubtitle').value = existing ? (existing.subtitle || '') : '';
    document.getElementById('prodCategory').value = existing ? existing.category : 'kurtas';
    document.getElementById('prodBadge').value = existing ? (existing.badge || '') : '';
    document.getElementById('prodPrice').value = existing ? existing.price : 1999;
    document.getElementById('prodOriginalPrice').value = existing ? (existing.originalPrice || '') : 2999;
    document.getElementById('prodFabricLabel').value = existing ? (existing.fabricLabel || '') : 'Pure Combed Cotton';
    document.getElementById('prodOccasionLabel').value = existing ? (existing.occasionLabel || '') : 'Festive & Puja';
    document.getElementById('prodStock').value = existing ? (existing.stock ?? 20) : 20;
    document.getElementById('prodIsSale999').checked = existing ? Boolean(existing.isSale999) : false;
    document.getElementById('prodIsNew').checked = existing ? Boolean(existing.isNew) : true;
    document.getElementById('prodFeatured').checked = existing ? Boolean(existing.featured) : true;
    document.getElementById('prodImages').value = existing && Array.isArray(existing.images) ? existing.images.join('\n') : '';
    document.getElementById('prodDescription').value = existing ? (existing.description || '') : '';

    renderProductImagePreviews();
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderProductImagePreviews() {
    const strip = document.getElementById('prodImagePreviewStrip');
    const textarea = document.getElementById('prodImages');
    if (!strip || !textarea) return;
    const urls = textarea.value.split('\n').map(s => s.trim()).filter(Boolean);
    strip.innerHTML = urls.map(u => {
      const safe = safeImagePreviewUrl(u);
      return safe ? `<img src="${escapeHTML(safe)}" alt="Product thumb" class="prod-strip-thumb" />` : '';
    }).join('');
  }

  function setupProductEvents() {
    const searchInput = document.getElementById('adminProductSearch');
    if (searchInput) {
      searchInput.addEventListener('input', () => renderProductsTable(searchInput.value));
    }

    const addBtn = document.getElementById('addNewProductBtn');
    if (addBtn) addBtn.addEventListener('click', () => openProductEditor(null));

    const closeBtn = document.getElementById('closeProductEditorBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        document.getElementById('adminProductEditorCard').style.display = 'none';
      });
    }

    const prodImagesEl = document.getElementById('prodImages');
    if (prodImagesEl) prodImagesEl.addEventListener('input', renderProductImagePreviews);

    const uploadProdImgBtn = document.getElementById('prodImageUploadBtn');
    const uploadProdImgInp = document.getElementById('prodImageUploadInput');
    if (uploadProdImgBtn && uploadProdImgInp) {
      uploadProdImgBtn.addEventListener('click', async () => {
        const file = uploadProdImgInp.files && uploadProdImgInp.files[0];
        if (!file) {
          showToast('Select a product image file first.', 'error');
          return;
        }
        uploadProdImgBtn.disabled = true;
        uploadProdImgBtn.textContent = 'Uploading...';
        const res = await window.VikamourSupabase.uploadSiteMedia(file, 'products');
        uploadProdImgBtn.disabled = false;
        uploadProdImgBtn.textContent = 'Upload & Append Image';
        if (res.success) {
          const cur = prodImagesEl.value.trim();
          prodImagesEl.value = cur ? `${cur}\n${res.publicUrl}` : res.publicUrl;
          uploadProdImgInp.value = '';
          renderProductImagePreviews();
          showToast('Product photo uploaded & added!', 'success');
        } else {
          showToast(res.message || 'Upload failed', 'error');
        }
      });
    }

    const prodForm = document.getElementById('adminProductForm');
    if (prodForm) {
      prodForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('prodId').value.trim();
        const existing = ADMIN_STATE.products.find(p => p.id === id);
        const images = document.getElementById('prodImages').value.split('\n').map(s => s.trim()).filter(u => safeImagePreviewUrl(u));

        const payload = {
          id,
          name: document.getElementById('prodName').value.trim(),
          subtitle: document.getElementById('prodSubtitle').value.trim(),
          category: document.getElementById('prodCategory').value,
          gender: existing ? existing.gender : 'women',
          fabric: existing ? existing.fabric : 'cotton',
          fabricLabel: document.getElementById('prodFabricLabel').value.trim(),
          occasion: existing ? existing.occasion : 'festive',
          occasionLabel: document.getElementById('prodOccasionLabel').value.trim(),
          price: Number(document.getElementById('prodPrice').value),
          originalPrice: Number(document.getElementById('prodOriginalPrice').value) || null,
          badge: document.getElementById('prodBadge').value.trim(),
          stock: parseInt(document.getElementById('prodStock').value, 10) || 0,
          isSale999: document.getElementById('prodIsSale999').checked,
          isNew: document.getElementById('prodIsNew').checked,
          featured: document.getElementById('prodFeatured').checked,
          images: images.length > 0 ? images : ['https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80'],
          colors: existing && existing.colors ? existing.colors : [{ name: 'Festive Signature', hex: '#D90368' }],
          sizes: existing && existing.sizes ? existing.sizes : ['S', 'M', 'L', 'XL'],
          description: document.getElementById('prodDescription').value.trim()
        };

        const res = await window.VikamourSupabase.upsertProduct(payload);
        if (res.success) {
          showToast('Product saved to Supabase catalog!', 'success');
          document.getElementById('adminProductEditorCard').style.display = 'none';
          loadProductsData();
        } else {
          showToast(res.message || 'Failed to save product', 'error');
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Orders & Subscribers
  // ---------------------------------------------------------------------------
  async function loadOrdersAndSubscribers() {
    const ordersTbody = document.getElementById('adminOrdersTableBody');
    const subsList = document.getElementById('adminSubscribersList');

    const [ordersRes, subsRes] = await Promise.all([
      window.VikamourSupabase.fetchAllOrders(),
      window.VikamourSupabase.fetchNewsletterSubscribers()
    ]);

    if (ordersTbody) {
      const orders = (ordersRes && ordersRes.orders) || [];
      if (orders.length === 0) {
        ordersTbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--color-muted);">No orders recorded yet.</td></tr>';
      } else {
        ordersTbody.innerHTML = orders.map(ord => `
          <tr>
            <td><strong>${escapeHTML(ord.order_number)}</strong></td>
            <td>
              <div>${escapeHTML(ord.customer_name)}</div>
              <div class="admin-table-sub">${escapeHTML(ord.customer_email)}</div>
            </td>
            <td>${escapeHTML(ord.city)}, ${escapeHTML(ord.country || 'India')}</td>
            <td><strong>₹ ${Number(ord.total_amount).toLocaleString('en-IN')}</strong></td>
            <td>
              <select class="admin-status-select" data-order-id="${escapeHTML(ord.id)}">
                ${['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map(st => `
                  <option value="${st}" ${ord.status === st ? 'selected' : ''}>${st.toUpperCase()}</option>
                `).join('')}
              </select>
            </td>
            <td>${new Date(ord.created_at).toLocaleDateString('en-IN')}</td>
          </tr>
        `).join('');

        ordersTbody.querySelectorAll('.admin-status-select').forEach(sel => {
          sel.addEventListener('change', async () => {
            const up = await window.VikamourSupabase.updateOrderStatus(sel.dataset.orderId, sel.value);
            if (up.success) {
              showToast(`Order status updated to ${sel.value.toUpperCase()}`, 'success');
            } else {
              showToast(up.message || 'Could not update status', 'error');
            }
          });
        });
      }
    }

    if (subsList) {
      const subs = (subsRes && subsRes.subscribers) || [];
      if (subs.length === 0) {
        subsList.innerHTML = '<p style="font-size:0.85rem; color:var(--color-muted);">No newsletter subscribers yet.</p>';
      } else {
        subsList.innerHTML = subs.map(s => `
          <div class="subscriber-chip-row">
            <span><strong>${escapeHTML(s.email)}</strong></span>
            <span class="admin-table-sub">${escapeHTML(s.source || 'footer')} • ${new Date(s.created_at).toLocaleDateString('en-IN')}</span>
          </div>
        `).join('');
      }
    }
  }

  function setupSecurityEvents() {
    const passForm = document.getElementById('adminChangePasswordForm');
    if (passForm) {
      passForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const p1 = document.getElementById('newAdminPassword').value;
        const p2 = document.getElementById('confirmAdminPassword').value;
        if (p1.length < 8) {
          showToast('Password must be at least 8 characters.', 'error');
          return;
        }
        if (p1 !== p2) {
          showToast('Passwords do not match.', 'error');
          return;
        }
        const res = await window.VikamourSupabase.updateAdminPassword(p1);
        if (res.success) {
          passForm.reset();
          showToast('Administrator password updated securely!', 'success');
        } else {
          showToast(res.message || 'Failed to update password', 'error');
        }
      });
    }

    const refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    if (refreshOrdersBtn) refreshOrdersBtn.addEventListener('click', loadOrdersAndSubscribers);
  }

  // ---------------------------------------------------------------------------
  // Initialize Studio
  // ---------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    setupAuthEvents();
    setupTabs();
    setupMediaLibraryEvents();
    setupProductEvents();
    setupSecurityEvents();
    verifyAdminSession();
  });
})();
