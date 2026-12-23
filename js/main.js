(() => {
  const pages = Array.from(document.querySelectorAll('.page[data-page]'));
  const navLinks = Array.from(document.querySelectorAll('[data-page-target]'));
  const stageEl = document.querySelector('.stage');
  const pfScroll = document.getElementById('portfolio');
  const pfSearch = document.getElementById('pf-search');

  if (!pages.length) return;

  const isDesktop = () => window.matchMedia('(min-width: 861px)').matches;
  const portfolioIdx = pages.findIndex((p) => p.id === 'portfolio');
  let activeIndex = 0;
  let wheelAccum = 0;
  let wheelLockUntil = 0;
  let wheelResetTimer = null;

  function applyState(nextIndex, updateHash = true) {
    const clamped = Math.max(0, Math.min(pages.length - 1, nextIndex));
    activeIndex = clamped;

    pages.forEach((page, i) => {
      if (i < activeIndex) page.dataset.state = 'above';
      else if (i > activeIndex) page.dataset.state = 'below';
      else page.dataset.state = 'active';
      page.setAttribute('aria-hidden', i === activeIndex ? 'false' : 'true');
    });

    const activeId = pages[activeIndex].id;
    if (stageEl) {
      stageEl.classList.toggle('is-overview', activeId === 'overview');
      stageEl.classList.toggle('is-portfolio', activeId === 'portfolio');
    }
    navLinks.forEach((link) => {
      const match = link.dataset.pageTarget === activeId;
      link.classList.toggle('is-active', match);
      if (match) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (updateHash && activeId) {
      history.replaceState(null, '', `#${activeId}`);
    }

    window.dispatchEvent(new CustomEvent('xplorer:pagechange', { detail: { index: activeIndex } }));
  }

  // Unified 53-company Portfolio rendering, filtering, and keyword search
  const companies = window.XPLORER_PORTFOLIO || [];
  const pfGrid = document.getElementById('pf-grid');
  const pfCount = document.getElementById('pf-count');
  const pfEmpty = document.getElementById('pf-empty');
  const pfFilterBtns = Array.from(document.querySelectorAll('[data-pf-filter]'));
  let activeFilter = window.location.hash === '#exit' ? 'exit' : 'all';
  let query = '';

  function renderPortfolio() {
    if (!pfGrid) return;
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

    const filtered = companies.filter((c) => {
      if (activeFilter === 'exit' && !c.exit) return false;
      if (terms.length) {
        const hay = `${c.name} ${c.desc} ${c.sector} ${c.outcome}`.toLowerCase();
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    pfGrid.replaceChildren();
    const frag = document.createDocumentFragment();

    filtered.forEach((c) => {
      const li = document.createElement('li');
      li.className =
        'pf-card' +
        (c.exit ? ' is-exit' : '') +
        (c.ipo ? ' is-ipo' : '') +
        (c.closed ? ' is-closed' : '');

      const inner = document.createElement(c.href ? 'a' : 'div');
      inner.className = 'pf-card__inner';
      if (c.href) {
        inner.setAttribute('href', c.href);
        inner.setAttribute('target', '_blank');
        inner.setAttribute('rel', 'noopener noreferrer');
      }

      const media = document.createElement('div');
      media.className = 'pf-card__media';
      if (c.photo) {
        const img = document.createElement('img');
        img.className = 'pf-card__photo';
        img.src = c.photo;
        img.alt = c.name;
        img.loading = 'lazy';
        media.appendChild(img);
      } else if (c.logo) {
        const logo = document.createElement('img');
        logo.className = 'pf-card__plate-logo';
        logo.src = c.logo;
        logo.alt = c.name;
        logo.loading = 'lazy';
        media.appendChild(logo);
      }

      const body = document.createElement('div');
      body.className = 'pf-card__body';

      const top = document.createElement('div');
      top.className = 'pf-card__top';

      const idWrap = document.createElement('div');
      idWrap.className = 'pf-card__id';

      // Avoid duplicating wordmark when the top frame already displays the logo plate
      if (!c.photo && c.logo && c.logoHasName) {
        const nameEl = document.createElement('span');
        nameEl.className = 'pf-card__name';
        nameEl.textContent = c.name;
        idWrap.appendChild(nameEl);
      } else if (c.logo && c.logoHasName) {
        const wordmark = document.createElement('img');
        wordmark.className = 'pf-card__wordmark';
        wordmark.src = c.logo;
        wordmark.alt = c.name;
        wordmark.loading = 'lazy';
        idWrap.appendChild(wordmark);
      } else {
        if (c.photo && c.logo) {
          const icon = document.createElement('img');
          icon.className = 'pf-card__icon';
          icon.src = c.logo;
          icon.alt = '';
          icon.loading = 'lazy';
          idWrap.appendChild(icon);
        }
        const nameEl = document.createElement('span');
        nameEl.className = 'pf-card__name';
        nameEl.textContent = c.name;
        idWrap.appendChild(nameEl);
      }

      top.appendChild(idWrap);

      if (c.href) {
        const ext = document.createElement('span');
        ext.className = 'pf-card__ext';
        ext.setAttribute('aria-hidden', 'true');
        ext.textContent = '↗';
        top.appendChild(ext);
      }
      body.appendChild(top);

      if (c.desc) {
        const descEl = document.createElement('p');
        descEl.className = 'pf-card__desc';
        descEl.textContent = c.desc;
        body.appendChild(descEl);
      }

      const meta = document.createElement('div');
      meta.className = 'pf-card__meta';

      const sectorEl = document.createElement('span');
      sectorEl.className = 'pf-card__sector';
      sectorEl.textContent = c.sector || '';
      meta.appendChild(sectorEl);

      // Leave status blank for active (non-exited) companies
      if (c.exit && c.outcome) {
        const statusEl = document.createElement('span');
        statusEl.className = 'pf-card__status';
        statusEl.textContent = c.outcome;
        meta.appendChild(statusEl);
      }

      body.appendChild(meta);
      inner.append(media, body);
      li.appendChild(inner);
      frag.appendChild(li);
    });

    pfGrid.appendChild(frag);
    if (pfCount) pfCount.textContent = `Showing ${filtered.length} of ${companies.length}`;
    if (pfEmpty) pfEmpty.hidden = filtered.length > 0;

    pfFilterBtns.forEach((btn) => {
      const match = btn.dataset.pfFilter === activeFilter;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
  }

  pfFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.pfFilter;
      renderPortfolio();
      if (pfScroll) pfScroll.scrollTop = 0;
    });
  });

  if (pfSearch) {
    pfSearch.addEventListener('input', (event) => {
      query = event.target.value;
      renderPortfolio();
      if (pfScroll) pfScroll.scrollTop = 0;
    });
  }

  renderPortfolio();

  const initialHash = window.location.hash.replace('#', '');
  const initialIdx = initialHash === 'exit' ? portfolioIdx : pages.findIndex((p) => p.id === initialHash);
  applyState(initialIdx >= 0 ? initialIdx : 0, false);

  // Rotary wheel on desktop: turns pages smoothly, and allows native scrolling inside the Portfolio grid
  window.addEventListener(
    'wheel',
    (event) => {
      if (!isDesktop()) return;
      if (event.ctrlKey || event.metaKey) return;

      const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;

      // When on Portfolio, allow scrolling naturally through the 53-company grid;
      // scrolling UP at the very top turns the wheel back to "How we work".
      if (activeIndex === portfolioIdx && pfScroll) {
        const atTop = pfScroll.scrollTop <= 1;
        if (delta > 0 || !atTop) {
          wheelAccum = 0;
          return;
        }
      }

      event.preventDefault();

      const now = performance.now();
      if (now < wheelLockUntil) return;

      wheelAccum += delta;

      clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => {
        wheelAccum = 0;
      }, 140);

      const threshold = 42;
      if (Math.abs(wheelAccum) >= threshold) {
        const direction = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        const target = activeIndex + direction;
        if (target >= 0 && target < pages.length) {
          wheelLockUntil = now + 560;
          applyState(target);
        }
      }
    },
    { passive: false }
  );

  window.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName;
    const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

    // Escape clears search when focused in search box
    if (event.key === 'Escape' && inInput && document.activeElement === pfSearch) {
      if (pfSearch.value) {
        pfSearch.value = '';
        query = '';
        renderPortfolio();
      } else {
        pfSearch.blur();
      }
      return;
    }

    if (inInput) return;

    // On Portfolio tab, typing any keyword character or '/' focuses search immediately
    if (activeIndex === portfolioIdx && pfSearch && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === '/') {
        event.preventDefault();
        pfSearch.focus();
        return;
      }
      if (event.key.length === 1 && /^[a-zA-Z0-9]$/.test(event.key)) {
        pfSearch.focus();
        return;
      }
    }

    if (!isDesktop()) return;

    if (event.key === 'ArrowDown' || event.key === 'PageDown') {
      if (activeIndex === portfolioIdx) return;
      event.preventDefault();
      applyState(activeIndex + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      if (activeIndex === portfolioIdx && pfScroll && pfScroll.scrollTop > 1) return;
      event.preventDefault();
      applyState(activeIndex - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      applyState(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      applyState(pages.length - 1);
    }
  });

  const mobileDrawer = document.querySelector('.mobile-drawer');
  const toggleBtn = document.querySelector('.mobile-bar__toggle');

  function closeDrawer() {
    if (!mobileDrawer || !toggleBtn) return;
    mobileDrawer.classList.remove('is-open');
    toggleBtn.setAttribute('aria-expanded', 'false');
  }

  document.querySelectorAll('[data-page-target]').forEach((el) => {
    el.addEventListener('click', (event) => {
      const targetId = el.dataset.pageTarget;
      const idx = pages.findIndex((p) => p.id === targetId);
      if (idx < 0) return;

      if (isDesktop()) {
        event.preventDefault();
        applyState(idx);
      } else {
        closeDrawer();
      }
    });
  });

  if (toggleBtn && mobileDrawer) {
    toggleBtn.addEventListener('click', () => {
      const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeDrawer();
      else {
        mobileDrawer.classList.add('is-open');
        toggleBtn.setAttribute('aria-expanded', 'true');
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
        closeDrawer();
        toggleBtn.focus();
      }
    });
  }

  // Architectural full-bleed media cells (live link sync + alternating crossfade)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Full-bleed atmospheric hero photography on Overview (Path Robotics, Canvas Technology, Pattern Labs)
  const heroImgs = Array.from(document.querySelectorAll('.stage__hero-img[data-hero-slide]'));
  const heroTicks = Array.from(document.querySelectorAll('.hero-tick[data-hero-target]'));
  const heroCaptionLink = document.getElementById('hero-caption-link');
  const heroCaptionLabel = document.getElementById('hero-caption-label');

  if (heroImgs.length) {
    let heroCurrent = 0;
    let heroTimer = null;

    function showHeroSlide(index) {
      heroCurrent = ((index % heroImgs.length) + heroImgs.length) % heroImgs.length;
      const activeImg = heroImgs[heroCurrent];

      heroImgs.forEach((img, i) => img.classList.toggle('is-active', i === heroCurrent));
      heroTicks.forEach((btn, i) => {
        const match = i === heroCurrent;
        btn.classList.toggle('is-active', match);
        btn.setAttribute('aria-selected', match ? 'true' : 'false');
      });

      const label = activeImg.dataset.heroLabel || '';
      const href = (activeImg.dataset.heroHref || '').trim();
      if (heroCaptionLabel) heroCaptionLabel.textContent = label;
      if (heroCaptionLink) {
        if (href) {
          heroCaptionLink.setAttribute('href', href);
          heroCaptionLink.setAttribute('target', '_blank');
          heroCaptionLink.setAttribute('rel', 'noopener noreferrer');
          heroCaptionLink.setAttribute('aria-label', `Visit ${label}`);
          heroCaptionLink.classList.add('is-clickable');
        } else {
          heroCaptionLink.removeAttribute('href');
          heroCaptionLink.removeAttribute('target');
          heroCaptionLink.removeAttribute('rel');
          heroCaptionLink.setAttribute('aria-label', label);
          heroCaptionLink.classList.remove('is-clickable');
        }
      }
    }

    function restartHeroTimer() {
      if (reduceMotion || heroImgs.length < 2) return;
      clearInterval(heroTimer);
      heroTimer = setInterval(() => {
        if (activeIndex === 0 || !isDesktop()) {
          showHeroSlide(heroCurrent + 1);
        }
      }, 7200);
    }

    heroTicks.forEach((btn) => {
      btn.addEventListener('click', () => {
        showHeroSlide(Number(btn.dataset.heroTarget) || 0);
        restartHeroTimer();
      });
    });

    showHeroSlide(0);
    restartHeroTimer();
  }

  document.querySelectorAll('[data-gallery]').forEach((root) => {
    const imgs = Array.from(root.querySelectorAll('.media-cell__img'));
    const caption = root.querySelector('[data-gallery-caption]');
    const link = root.querySelector('.media-cell__link');
    const keys = imgs.map((img) => img.dataset.slide);
    let current = 0;

    function syncSlide() {
      const activeImg = imgs[current];
      const label = activeImg.dataset.label || activeImg.alt.split(' ')[0];
      const href = (activeImg.dataset.href || '').trim();

      if (caption) caption.textContent = label;
      if (link) {
        if (href) {
          link.setAttribute('href', href);
          link.setAttribute('aria-label', `Visit ${label}`);
          root.classList.add('is-clickable');
        } else {
          link.removeAttribute('href');
          link.setAttribute('aria-label', label);
          root.classList.remove('is-clickable');
        }
      }
    }

    function show(key) {
      const idx = keys.indexOf(key);
      if (idx < 0) return;
      current = idx;
      imgs.forEach((img, i) => img.classList.toggle('is-active', i === current));
      syncSlide();
    }

    syncSlide();

    const intervalMs = Number(root.dataset.autoplay);
    if (!reduceMotion && intervalMs && keys.length >= 2) {
      setInterval(() => {
        show(keys[(current + 1) % keys.length]);
      }, intervalMs);
    }
  });
})();
