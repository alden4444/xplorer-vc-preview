(() => {
  const companies = window.XPLORER_PORTFOLIO || [];
  const listEl = document.getElementById('portfolio-list');
  const countEl = document.getElementById('dir-count');
  const emptyEl = document.getElementById('portfolio-empty');
  const filterBtns = Array.from(document.querySelectorAll('[data-filter]'));
  const searchDesktop = document.getElementById('portfolio-search');
  const searchMobile = document.getElementById('portfolio-search-mobile');

  if (!listEl || !companies.length) return;

  let activeFilter = window.location.hash === '#exit' ? 'exit' : 'all';
  let query = '';

  function render() {
    const q = query.trim().toLowerCase();
    const filtered = companies.filter((c) => {
      if (activeFilter === 'exit' && !c.exit) return false;
      if (activeFilter === 'active' && c.exit) return false;
      if (q) {
        const hay = `${c.name} ${c.desc} ${c.sector} ${c.outcome}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    listEl.replaceChildren();
    const frag = document.createDocumentFragment();

    filtered.forEach((c) => {
      const li = document.createElement('li');
      li.className = 'dir-card' + (c.exit ? ' is-exit' : '') + (c.ipo ? ' is-ipo' : '');

      const wrapper = document.createElement(c.href ? 'a' : 'div');
      wrapper.className = 'dir-card__inner';
      if (c.href) {
        wrapper.setAttribute('href', c.href);
        wrapper.setAttribute('target', '_blank');
        wrapper.setAttribute('rel', 'noopener noreferrer');
      }

      const media = document.createElement('div');
      media.className = 'dir-card__media';

      if (c.photo) {
        const photoImg = document.createElement('img');
        photoImg.className = 'dir-card__photo';
        photoImg.src = c.photo;
        photoImg.alt = c.name;
        photoImg.loading = 'lazy';
        media.appendChild(photoImg);
      } else if (c.logo) {
        const plateLogo = document.createElement('img');
        plateLogo.className = 'dir-card__plate-logo';
        plateLogo.src = c.logo;
        plateLogo.alt = c.name;
        plateLogo.loading = 'lazy';
        media.appendChild(plateLogo);
      }

      const body = document.createElement('div');
      body.className = 'dir-card__body';

      const top = document.createElement('div');
      top.className = 'dir-card__top';

      const idWrap = document.createElement('div');
      idWrap.className = 'dir-card__id';

      if (c.photo && c.logo) {
        const miniLogo = document.createElement('img');
        miniLogo.className = 'dir-card__mini-logo';
        miniLogo.src = c.logo;
        miniLogo.alt = '';
        miniLogo.loading = 'lazy';
        idWrap.appendChild(miniLogo);
      }

      const nameEl = document.createElement('span');
      nameEl.className = 'dir-card__name';
      nameEl.textContent = c.name;
      idWrap.appendChild(nameEl);

      top.appendChild(idWrap);

      if (c.href) {
        const ext = document.createElement('span');
        ext.className = 'dir-card__ext';
        ext.setAttribute('aria-hidden', 'true');
        ext.textContent = '↗';
        top.appendChild(ext);
      }

      body.appendChild(top);

      if (c.desc) {
        const descEl = document.createElement('p');
        descEl.className = 'dir-card__desc';
        descEl.textContent = c.desc;
        body.appendChild(descEl);
      }

      const meta = document.createElement('div');
      meta.className = 'dir-card__meta';

      const sectorEl = document.createElement('span');
      sectorEl.className = 'dir-card__sector';
      sectorEl.textContent = c.sector || '';

      const statusEl = document.createElement('span');
      statusEl.className = 'dir-card__status';
      statusEl.textContent = c.outcome;

      meta.append(sectorEl, statusEl);
      body.appendChild(meta);

      wrapper.append(media, body);
      li.appendChild(wrapper);
      frag.appendChild(li);
    });

    listEl.appendChild(frag);
    if (countEl) countEl.textContent = `Showing ${filtered.length} of ${companies.length}`;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;

    filterBtns.forEach((btn) => {
      const match = btn.dataset.filter === activeFilter;
      btn.classList.toggle('is-active', match);
      if (btn.hasAttribute('aria-pressed')) {
        btn.setAttribute('aria-pressed', match ? 'true' : 'false');
      }
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      render();
      if (activeFilter === 'exit') history.replaceState(null, '', '#exit');
      else if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    });
  });

  function onSearch(value) {
    query = value;
    if (searchDesktop && searchDesktop.value !== value) searchDesktop.value = value;
    if (searchMobile && searchMobile.value !== value) searchMobile.value = value;
    render();
  }

  if (searchDesktop) searchDesktop.addEventListener('input', (e) => onSearch(e.target.value));
  if (searchMobile) searchMobile.addEventListener('input', (e) => onSearch(e.target.value));

  // Subtle scroll-linked shader morph on the directory page too
  let lastStage = 0;
  window.addEventListener(
    'scroll',
    () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = window.scrollY / maxScroll;
      const stage = Math.min(3, Math.floor(ratio * 4));
      if (stage !== lastStage) {
        lastStage = stage;
        window.dispatchEvent(new CustomEvent('xplorer:pagechange', { detail: { index: stage } }));
      }
    },
    { passive: true }
  );

  render();
})();
