// S-02 レシピ詳細：材料・手順・作った記録・★

(function () {
  'use strict';

  const {
    store,
    escapeHtml,
    formatDate,
    todayString,
    categoryName,
    labelChipsHtml,
    isHttpUrl,
    showToast,
  } = window.RecipeMock;

  function factsHtml(recipe) {
    const cooked = formatDate(recipe.lastCookedOn);
    return `
      <div class="fact"><dt>何人分</dt><dd>${recipe.servings ? `${recipe.servings}人分` : '—'}</dd></div>
      <div class="fact"><dt>最後に作った日</dt><dd>${cooked || 'まだ作っていません'}</dd></div>
      <div class="fact"><dt>作った回数</dt><dd>${recipe.cookedCount}回</dd></div>`;
  }

  function starHtml(recipe) {
    const label = recipe.favorite ? 'お気に入りから外す' : 'お気に入りに追加';
    return `<button type="button" id="detail-star" class="star star--large" aria-pressed="${recipe.favorite}" aria-label="${label}">${recipe.favorite ? '★' : '☆'}</button>`;
  }

  function urlHtml(recipe) {
    if (!recipe.url || !isHttpUrl(recipe.url)) return '';
    return `
      <p class="detail__url">
        <span class="detail__url-name">元のレシピ：</span>
        <a href="${escapeHtml(recipe.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(recipe.url)}</a>
      </p>`;
  }

  // 材料と手順は、押すと ✓ が付く（F-81・F-82）。保存はしない。
  function ingredientsHtml(recipe) {
    if (recipe.ingredients.length === 0) return '<p class="muted">材料はまだ入っていません</p>';
    const rows = recipe.ingredients
      .map(
        (row, i) => `
        <li>
          <label class="check-row">
            <input type="checkbox" id="ing-${i}">
            <span class="check-row__text">${escapeHtml(row.name)}</span>
            <span class="check-row__amount">${escapeHtml(row.amount)}</span>
          </label>
        </li>`
      )
      .join('');
    return `<ul class="check-list">${rows}</ul>`;
  }

  function stepsHtml(recipe) {
    if (recipe.steps.length === 0) return '<p class="muted">手順はまだ入っていません</p>';
    const rows = recipe.steps
      .map(
        (text, i) => `
        <li>
          <label class="check-row check-row--step">
            <input type="checkbox" id="step-${i}">
            <span class="check-row__num">${i + 1}</span>
            <span class="check-row__text">${escapeHtml(text)}</span>
          </label>
        </li>`
      )
      .join('');
    return `<ol class="check-list">${rows}</ol>`;
  }

  /**
   * @param {HTMLElement} container
   * @param {number} id
   * @returns {boolean} レシピが見つかったか
   */
  function renderDetail(container, id) {
    const recipe = store.findRecipe(id);
    if (!recipe) return false;

    container.innerHTML = `
      <a class="back-link" href="${escapeHtml(store.getLastListHash())}">← 一覧に戻る</a>
      <article class="detail">
        <header class="detail__head">
          <h1 class="page-title">${escapeHtml(recipe.name)}</h1>
          <span id="star-box">${starHtml(recipe)}</span>
        </header>
        <div class="detail__tags">
          <span class="detail__category">${escapeHtml(categoryName(recipe.categoryId))}</span>
          <div class="chip-list">${labelChipsHtml(recipe.labelIds)}</div>
        </div>
        <dl id="facts" class="facts">${factsHtml(recipe)}</dl>
        <div class="detail__actions">
          <button type="button" id="cooked" class="button button--primary">作った</button>
          <button type="button" class="button" data-unsupported="編集">編集</button>
          <button type="button" class="button button--danger-outline" data-unsupported="削除">削除</button>
        </div>
        ${urlHtml(recipe)}
        <div class="detail__body">
          <section class="detail__section">
            <h2 class="section-title">材料</h2>
            ${ingredientsHtml(recipe)}
          </section>
          <section class="detail__section">
            <h2 class="section-title">作り方</h2>
            ${stepsHtml(recipe)}
          </section>
        </div>
        ${recipe.memo ? `<section class="detail__section"><h2 class="section-title">メモ</h2><p class="memo">${escapeHtml(recipe.memo)}</p></section>` : ''}
      </article>`;

    const refresh = () => {
      const latest = store.findRecipe(id);
      container.querySelector('#facts').innerHTML = factsHtml(latest);
      container.querySelector('#star-box').innerHTML = starHtml(latest);
    };

    container.querySelector('#star-box').addEventListener('click', () => {
      const latest = store.findRecipe(id);
      store.updateRecipe(id, { favorite: !latest.favorite });
      refresh();
      container.querySelector('#detail-star').focus();
    });

    // 「作った」：日付を今日に、回数を1つ増やす。5秒だけ取り消せる（F-30・F-31）
    container.querySelector('#cooked').addEventListener('click', () => {
      const before = store.findRecipe(id);
      const previous = {
        lastCookedOn: before.lastCookedOn,
        cookedCount: before.cookedCount,
      };
      store.updateRecipe(id, {
        lastCookedOn: todayString(),
        cookedCount: before.cookedCount + 1,
      });
      refresh();
      showToast('記録しました', {
        actionLabel: '取り消す',
        onAction: () => {
          store.updateRecipe(id, previous);
          if (container.isConnected) refresh();
          showToast('取り消しました', { duration: 3000 });
        },
      });
    });

    return true;
  }

  window.RecipeMock.views.detail = renderDetail;
})();
