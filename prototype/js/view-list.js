// S-01 レシピ一覧：検索・絞り込み・★・カード

(function () {
  'use strict';

  const { store, escapeHtml, formatDate, categoryName, labelChipsHtml } =
    window.RecipeMock;

  const SEARCH_WAIT_MS = 300; // 入力が止まってから絞るまでの待ち時間（R-20）

  // ---- 絞り込みの条件と、住所（#/recipes?...）の行き来 ----

  /**
   * 住所の「?」のあとから、条件を読み取る。
   * @param {string} query 例："q=カレー&label=1&fav=1"
   */
  function parseFilters(query) {
    const params = new URLSearchParams(query);
    return {
      q: params.get('q') || '',
      category: params.get('category') || 'all', // all / none / 番号
      labels: params.getAll('label').map(Number).filter(Number.isInteger),
      fav: params.get('fav') === '1',
    };
  }

  /** 条件を、住所の形に戻す */
  function filtersToHash(filters) {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.category !== 'all') params.set('category', filters.category);
    filters.labels.forEach((id) => params.append('label', String(id)));
    if (filters.fav) params.set('fav', '1');
    const text = params.toString();
    return text ? `#/recipes?${text}` : '#/recipes';
  }

  /** 検索欄以外で、選んでいる条件の数（スマホの「絞り込み (2)」） */
  function countFilters(filters) {
    return (
      (filters.category !== 'all' ? 1 : 0) +
      filters.labels.length +
      (filters.fav ? 1 : 0)
    );
  }

  /** 条件に合うレシピを、更新が新しい順に返す（R-21・R-30） */
  function applyFilters(recipes, filters) {
    const keyword = filters.q.trim().toLowerCase();
    return recipes
      .filter((r) => !keyword || r.name.toLowerCase().includes(keyword))
      .filter((r) => {
        if (filters.category === 'all') return true;
        if (filters.category === 'none') return r.categoryId === null;
        return r.categoryId === Number(filters.category);
      })
      .filter((r) => filters.labels.every((id) => r.labelIds.includes(id)))
      .filter((r) => !filters.fav || r.favorite)
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  // ---- 画面の部品 ----

  function filtersHtml(filters) {
    const categoryOptions = [
      `<option value="all">すべて</option>`,
      ...store.categories.map(
        (c) =>
          `<option value="${c.id}" ${String(c.id) === filters.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
      ),
      `<option value="none" ${filters.category === 'none' ? 'selected' : ''}>未分類</option>`,
    ].join('');

    const labelButtons = store.labels
      .map((label) => {
        const on = filters.labels.includes(label.id);
        return `<button type="button" class="chip chip--${label.color} chip--toggle" data-label-id="${label.id}" aria-pressed="${on}">${on ? '✓ ' : ''}${escapeHtml(label.name)}</button>`;
      })
      .join('');

    return `
      <div class="filters__row">
        <label class="filters__field">
          <span class="filters__name">カテゴリー</span>
          <select id="filter-category">${categoryOptions}</select>
        </label>
        <button type="button" id="filter-fav" class="toggle-button" aria-pressed="${filters.fav}">
          ${filters.fav ? '★' : '☆'} ★だけ
        </button>
      </div>
      <div class="filters__row">
        <span class="filters__name" id="label-filter-name">ラベル（全部付いているもの）</span>
        <div class="chip-list" role="group" aria-labelledby="label-filter-name">${labelButtons}</div>
      </div>`;
  }

  function cardHtml(recipe) {
    const cooked = formatDate(recipe.lastCookedOn);
    return `
      <article class="card">
        <a class="card__link" href="#/recipes/${recipe.id}">
          <h2 class="card__title">${escapeHtml(recipe.name)}</h2>
          <p class="card__category">${escapeHtml(categoryName(recipe.categoryId))}</p>
          <div class="chip-list">${labelChipsHtml(recipe.labelIds)}</div>
          <p class="card__cooked">${cooked ? `最後に作った日：${cooked}` : 'まだ作っていません'}</p>
        </a>
        ${starButtonHtml(recipe)}
      </article>`;
  }

  function starButtonHtml(recipe) {
    const label = recipe.favorite ? 'お気に入りから外す' : 'お気に入りに追加';
    return `<button type="button" class="star" data-star-id="${recipe.id}" aria-pressed="${recipe.favorite}" aria-label="${escapeHtml(recipe.name)}を${label}">${recipe.favorite ? '★' : '☆'}</button>`;
  }

  function resultsHtml(found) {
    if (store.getRecipes().length === 0) {
      return `
        <div class="empty">
          <p>まだレシピがありません</p>
          <a class="button button--primary" href="#/recipes/new">＋レシピを登録</a>
        </div>`;
    }
    if (found.length === 0) {
      return `
        <div class="empty">
          <p>条件に合うレシピがありません</p>
          <button type="button" class="button" data-action="clear-filters">条件をすべて外す</button>
        </div>`;
    }
    return `<div class="card-grid">${found.map(cardHtml).join('')}</div>`;
  }

  // ---- 画面を描く ----

  /**
   * @param {HTMLElement} container
   * @param {string} query
   */
  function renderList(container, query) {
    let filters = parseFilters(query);
    let searchTimer = null;

    container.innerHTML = `
      <div class="page-head">
        <h1 class="page-title">レシピ</h1>
        <a class="button button--primary" href="#/recipes/new">＋レシピを登録</a>
      </div>
      <div class="search">
        <input type="search" id="search" class="search__input" placeholder="料理名で検索" aria-label="料理名で検索" value="${escapeHtml(filters.q)}" maxlength="50">
        <button type="button" id="filter-toggle" class="button filters-toggle" aria-expanded="false" aria-controls="filters"></button>
      </div>
      <div id="filters" class="filters"></div>
      <p id="result-count" class="result-count"></p>
      <div id="results"></div>`;

    const filtersBox = container.querySelector('#filters');
    const toggle = container.querySelector('#filter-toggle');

    /** 描き直したあとも、さっき操作していたボタンに操作の位置を戻す */
    function focusKey() {
      const el = document.activeElement;
      if (!el || !container.contains(el)) return null;
      if (el.id) return `#${el.id}`;
      if (el.dataset.labelId) return `[data-label-id="${el.dataset.labelId}"]`;
      if (el.dataset.starId) return `[data-star-id="${el.dataset.starId}"]`;
      return null;
    }

    function update(nextFilters) {
      const key = focusKey();
      filters = nextFilters;
      const hash = filtersToHash(filters);
      history.replaceState(null, '', hash);
      store.setLastListHash(hash);

      const found = applyFilters(store.getRecipes(), filters);
      filtersBox.innerHTML = filtersHtml(filters);
      container.querySelector('#results').innerHTML = resultsHtml(found);
      container.querySelector('#result-count').textContent = `${found.length}件`;
      const n = countFilters(filters);
      toggle.textContent = n > 0 ? `絞り込み (${n})` : '絞り込み';

      const again = key && container.querySelector(key);
      if (again) again.focus();
    }

    container.querySelector('#search').addEventListener('input', (event) => {
      const q = event.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => update({ ...filters, q }), SEARCH_WAIT_MS);
    });

    toggle.addEventListener('click', () => {
      const open = filtersBox.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    filtersBox.addEventListener('change', (event) => {
      if (event.target.id === 'filter-category') {
        update({ ...filters, category: event.target.value });
      }
    });

    container.addEventListener('click', (event) => {
      const target = event.target.closest('button');
      if (!target) return;

      if (target.id === 'filter-fav') {
        update({ ...filters, fav: !filters.fav });
      } else if (target.dataset.labelId) {
        const id = Number(target.dataset.labelId);
        const labels = filters.labels.includes(id)
          ? filters.labels.filter((x) => x !== id)
          : [...filters.labels, id];
        update({ ...filters, labels });
      } else if (target.dataset.starId) {
        const recipe = store.findRecipe(Number(target.dataset.starId));
        store.updateRecipe(recipe.id, { favorite: !recipe.favorite });
        update(filters); // 並び順は変わらない（updatedAt を変えない）
      } else if (target.dataset.action === 'clear-filters') {
        container.querySelector('#search').value = '';
        update(parseFilters(''));
      }
    });

    update(filters);
  }

  window.RecipeMock.views.list = renderList;
})();
