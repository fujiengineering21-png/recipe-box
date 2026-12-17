// 共通の部品：データの置き場所（メモリの中だけ）と、小さな道具。
// モックなので保存はしない。再読み込みすると data.js の中身に戻る。

(function () {
  'use strict';

  const data = window.RecipeMockData;

  /**
   * レシピを深く写す（元のデータを書き換えないため）。
   * @param {object} recipe
   * @returns {object}
   */
  function cloneRecipe(recipe) {
    return {
      ...recipe,
      labelIds: [...recipe.labelIds],
      ingredients: recipe.ingredients.map((row) => ({ ...row })),
      steps: [...recipe.steps],
    };
  }

  // ---- データの置き場所 ----
  // 変えるときは、配列を作り直す（中身を直接書き換えない）。
  let recipes = data.recipes.map(cloneRecipe);
  let nextId = Math.max(...recipes.map((r) => r.id)) + 1;
  let lastListHash = '#/recipes';

  const store = {
    categories: data.categories,
    labels: data.labels,

    getRecipes() {
      return recipes;
    },

    /** @param {number} id */
    findRecipe(id) {
      return recipes.find((r) => r.id === id) || null;
    },

    /**
     * @param {number} id
     * @param {object} changes 変える項目だけ
     */
    updateRecipe(id, changes) {
      recipes = recipes.map((r) => (r.id === id ? { ...r, ...changes } : r));
      return store.findRecipe(id);
    },

    /** @param {object} fields id 以外の項目 */
    addRecipe(fields) {
      const recipe = { ...fields, id: nextId };
      nextId += 1;
      recipes = [...recipes, recipe];
      return recipe;
    },

    /** @param {number|null} id */
    findCategory(id) {
      return data.categories.find((c) => c.id === id) || null;
    },

    /** @param {number} id */
    findLabel(id) {
      return data.labels.find((l) => l.id === id) || null;
    },

    getLastListHash() {
      return lastListHash;
    },

    /** @param {string} hash */
    setLastListHash(hash) {
      lastListHash = hash;
    },
  };

  // ---- 小さな道具 ----

  const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  /**
   * 入力された文字を、画面に安全に出せる形にする。
   * @param {unknown} value
   * @returns {string}
   */
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
  }

  /** 今日の日付（パソコンの時計の日付）を "2026-12-17" の形で返す */
  function todayString() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /**
   * "2026-12-10" を "2026年12月10日" にする。空なら null。
   * @param {string|null} isoDate
   */
  function formatDate(isoDate) {
    if (!isoDate) return null;
    const [y, m, d] = isoDate.split('-');
    return `${y}年${Number(m)}月${Number(d)}日`;
  }

  /** @param {number|null} categoryId */
  function categoryName(categoryId) {
    const category = store.findCategory(categoryId);
    return category ? category.name : '未分類';
  }

  /**
   * ラベルを色付きの小さな札にする。
   * @param {number[]} labelIds
   */
  function labelChipsHtml(labelIds) {
    return labelIds
      .map((id) => store.findLabel(id))
      .filter(Boolean)
      .map(
        (label) =>
          `<span class="chip chip--${label.color}">${escapeHtml(label.name)}</span>`
      )
      .join('');
  }

  /**
   * http:// か https:// で始まる、正しい形の URL かどうか。
   * @param {string} value
   */
  function isHttpUrl(value) {
    if (!/^https?:\/\//i.test(value)) return false;
    try {
      new URL(value);
      return true;
    } catch (error) {
      return false;
    }
  }

  // ---- 知らせの帯（S-09） ----

  let toastTimer = null;

  /**
   * 画面の下に知らせを出す。
   * @param {string} message
   * @param {{ actionLabel?: string, onAction?: () => void, duration?: number }} [options]
   */
  function showToast(message, options = {}) {
    const { actionLabel, onAction, duration = 5000 } = options;
    const toast = document.getElementById('toast');
    clearTimeout(toastTimer);

    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    if (actionLabel && onAction) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast__action';
      button.textContent = actionLabel;
      button.addEventListener('click', () => {
        hideToast();
        onAction();
      });
      toast.appendChild(button);
    }

    toast.hidden = false;
    toastTimer = setTimeout(hideToast, duration);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    document.getElementById('toast').hidden = true;
  }

  window.RecipeMock = {
    store,
    escapeHtml,
    todayString,
    formatDate,
    categoryName,
    labelChipsHtml,
    isHttpUrl,
    showToast,
    views: {},
  };
})();
