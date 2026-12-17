// 画面の切り替え：住所の「#」のあとを見て、どの画面を描くか決める。
//   #/recipes            → S-01 一覧（?q=…&category=…&label=…&fav=1 で条件）
//   #/recipes/new        → S-03 登録
//   #/recipes/[番号]     → S-02 詳細
//   それ以外             → 一覧へ戻す（S-10 の代わり）

(function () {
  'use strict';

  const { views, showToast } = window.RecipeMock;
  const app = document.getElementById('app');

  function goToList() {
    location.replace('#/recipes');
  }

  /** ヘッダーの「レシピ」を、今いる画面として目立たせる */
  function markNav(path) {
    const link = document.querySelector('[data-nav="recipes"]');
    if (path.startsWith('/recipes')) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  function route() {
    const hash = location.hash || '#/recipes';
    const [path, query = ''] = hash.slice(1).split('?');

    // 画面ごとに新しい箱を用意する（前の画面の動きが残らないように）
    const view = document.createElement('div');
    app.replaceChildren(view);
    markNav(path);
    window.scrollTo(0, 0);

    if (path === '/recipes' || path === '/' || path === '') {
      views.list(view, query);
      return;
    }
    if (path === '/recipes/new') {
      views.form(view);
      return;
    }
    const match = path.match(/^\/recipes\/(\d+)$/);
    if (match && views.detail(view, Number(match[1]))) {
      app.focus({ preventScroll: true });
      return;
    }
    showToast('ページが見つかりません。一覧に戻りました', { duration: 3000 });
    goToList();
  }

  // 「モックでは未対応」のボタン（編集・削除・整理 など）
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-unsupported]');
    if (!button) return;
    showToast(`${button.dataset.unsupported}は、モックでは未対応です`, { duration: 3000 });
  });

  window.addEventListener('hashchange', route);
  route();
})();
