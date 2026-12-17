// S-03 レシピ登録：入力・行の追加と並べ替え・入力の確かめ

(function () {
  'use strict';

  const { store, escapeHtml, isHttpUrl, showToast } = window.RecipeMock;

  // 上限（機能一覧 R-04）
  const LIMITS = Object.freeze({
    name: 50,
    servingsMin: 1,
    servingsMax: 20,
    ingredientRows: 50,
    ingredientName: 30,
    ingredientAmount: 20,
    stepRows: 30,
    step: 500,
    url: 2000,
    memo: 2000,
  });

  // ---- 行の部品 ----

  function moveButtonsHtml(index, total, what) {
    const n = index + 1;
    return `
      <div class="row-buttons">
        <button type="button" class="icon-button" data-move="up" data-index="${index}" aria-label="${what}${n}を上へ" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="icon-button" data-move="down" data-index="${index}" aria-label="${what}${n}を下へ" ${index === total - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="icon-button" data-remove="${index}" aria-label="${what}${n}を消す">×</button>
      </div>`;
  }

  function ingredientRowsHtml(rows) {
    return rows
      .map(
        (row, i) => `
        <div class="edit-row" data-row="${i}">
          <input type="text" class="edit-row__name" value="${escapeHtml(row.name)}" placeholder="名前（例：玉ねぎ）" aria-label="材料${i + 1}の名前" maxlength="${LIMITS.ingredientName}">
          <input type="text" class="edit-row__amount" value="${escapeHtml(row.amount)}" placeholder="分量（例：1/2個）" aria-label="材料${i + 1}の分量" maxlength="${LIMITS.ingredientAmount}">
          ${moveButtonsHtml(i, rows.length, '材料')}
        </div>`
      )
      .join('');
  }

  function stepRowsHtml(rows) {
    return rows
      .map(
        (text, i) => `
        <div class="edit-row edit-row--step" data-row="${i}">
          <span class="edit-row__num" aria-hidden="true">${i + 1}</span>
          <textarea class="edit-row__step" rows="2" placeholder="手順${i + 1}" aria-label="手順${i + 1}" maxlength="${LIMITS.step}">${escapeHtml(text)}</textarea>
          ${moveButtonsHtml(i, rows.length, '手順')}
        </div>`
      )
      .join('');
  }

  /** 画面に入っている材料の行を読み取る */
  function readIngredients(box) {
    return [...box.querySelectorAll('.edit-row')].map((row) => ({
      name: row.querySelector('.edit-row__name').value,
      amount: row.querySelector('.edit-row__amount').value,
    }));
  }

  function readSteps(box) {
    return [...box.querySelectorAll('.edit-row__step')].map((el) => el.value);
  }

  /** 新しい配列で、i 番目と j 番目を入れ替える */
  function swap(list, i, j) {
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  }

  /**
   * 行の追加・削除・並べ替えを受け持つ。
   * @param {HTMLElement} box 行を入れる箱
   * @param {{ read: Function, html: Function, empty: () => any, max: number, what: string }} kind
   */
  function setupRows(box, addButton, kind) {
    const draw = (rows) => {
      box.innerHTML = kind.html(rows);
    };

    addButton.addEventListener('click', () => {
      const rows = kind.read(box);
      if (rows.length >= kind.max) {
        showToast(`${kind.what}は${kind.max}個までです`);
        return;
      }
      draw([...rows, kind.empty()]);
      const inputs = box.querySelectorAll('input, textarea');
      inputs[inputs.length - (kind.what === '材料' ? 2 : 1)].focus();
    });

    box.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const rows = kind.read(box);
      if (button.dataset.remove !== undefined) {
        const index = Number(button.dataset.remove);
        draw(rows.filter((_, i) => i !== index));
        addButton.focus();
      } else if (button.dataset.move) {
        const index = Number(button.dataset.index);
        const to = button.dataset.move === 'up' ? index - 1 : index + 1;
        draw(swap(rows, index, to));
        const again = box.querySelector(`[data-row="${to}"] [data-move="${button.dataset.move}"]:not([disabled])`)
          || box.querySelector(`[data-row="${to}"] [data-remove]`);
        if (again) again.focus();
      }
    });

    return draw;
  }

  // ---- 入力の確かめ（R-01〜R-05） ----

  /**
   * @returns {{ errors: Record<string, string>, recipe: object|null }}
   */
  function validate(form, ingredientBox, stepBox, labelIds) {
    const errors = {};
    const name = form.elements.name.value.trim();
    const servingsText = form.elements.servings.value.trim();
    const url = form.elements.url.value.trim();

    if (!name) errors.name = '料理名を入れてください';

    let servings = null;
    if (servingsText) {
      servings = Number(servingsText);
      if (!Number.isInteger(servings) || servings < LIMITS.servingsMin || servings > LIMITS.servingsMax) {
        errors.servings = `何人分は ${LIMITS.servingsMin}〜${LIMITS.servingsMax} の数字で入れてください`;
      }
    }

    if (url && !isHttpUrl(url)) errors.url = 'URL の形が正しくありません（http:// か https:// で始めてください）';

    // 名前も分量も空の行は捨てる。分量だけの行は誤り（R-03）
    const ingredients = readIngredients(ingredientBox)
      .map((row) => ({ name: row.name.trim(), amount: row.amount.trim() }))
      .filter((row) => row.name || row.amount);
    if (ingredients.some((row) => !row.name)) errors.ingredients = '材料の名前を入れてください';

    const steps = readSteps(stepBox).map((s) => s.trim()).filter(Boolean);

    if (Object.keys(errors).length > 0) return { errors, recipe: null };

    const categoryValue = form.elements.category.value;
    return {
      errors,
      recipe: {
        name,
        servings,
        categoryId: categoryValue ? Number(categoryValue) : null,
        labelIds,
        favorite: false,
        url,
        memo: form.elements.memo.value.trim(),
        ingredients,
        steps,
        lastCookedOn: null,
        cookedCount: 0,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  function showErrors(form, errors) {
    form.querySelectorAll('[data-error-for]').forEach((el) => {
      const message = errors[el.dataset.errorFor] || '';
      el.textContent = message;
      el.hidden = !message;
    });
    const first = form.querySelector('[data-error-for]:not([hidden])');
    if (first) {
      const field = first.closest('.field').querySelector('input, textarea, select');
      if (field) field.focus();
    }
  }

  // ---- 画面を描く ----

  /** @param {HTMLElement} container */
  function renderForm(container) {
    let labelIds = [];

    const categoryOptions = store.categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join('');

    container.innerHTML = `
      <a class="back-link" href="${escapeHtml(store.getLastListHash())}">← 一覧に戻る</a>
      <h1 class="page-title">レシピを登録</h1>
      <form id="recipe-form" class="form" novalidate>
        <div class="field">
          <label for="f-name">料理名 <span class="required">必須</span></label>
          <input type="text" id="f-name" name="name" maxlength="${LIMITS.name}" autocomplete="off">
          <p class="field-error" data-error-for="name" hidden></p>
        </div>

        <div class="field field--short">
          <label for="f-servings">何人分</label>
          <input type="number" id="f-servings" name="servings" min="${LIMITS.servingsMin}" max="${LIMITS.servingsMax}" inputmode="numeric">
          <p class="field-error" data-error-for="servings" hidden></p>
        </div>

        <div class="field">
          <label for="f-category">カテゴリー</label>
          <div class="field__inline">
            <select id="f-category" name="category">
              <option value="">選ばない（未分類）</option>
              ${categoryOptions}
            </select>
            <button type="button" class="link-button" data-unsupported="カテゴリーをその場で作る機能">＋新しく作る</button>
          </div>
        </div>

        <div class="field">
          <span class="field__label" id="f-labels-name">ラベル（いくつでも）</span>
          <div class="chip-list" id="f-labels" role="group" aria-labelledby="f-labels-name"></div>
        </div>

        <div class="field">
          <span class="field__label">材料</span>
          <div id="f-ingredients" class="edit-rows"></div>
          <p class="field-error" data-error-for="ingredients" hidden></p>
          <button type="button" id="add-ingredient" class="button button--small">＋材料を追加</button>
        </div>

        <div class="field">
          <span class="field__label">作り方の手順</span>
          <div id="f-steps" class="edit-rows"></div>
          <button type="button" id="add-step" class="button button--small">＋手順を追加</button>
        </div>

        <div class="field">
          <label for="f-url">URL（元のレシピ・動画）</label>
          <input type="url" id="f-url" name="url" maxlength="${LIMITS.url}" placeholder="https://" inputmode="url" autocomplete="off">
          <p class="field-error" data-error-for="url" hidden></p>
        </div>

        <div class="field">
          <label for="f-memo">メモ</label>
          <textarea id="f-memo" name="memo" rows="3" maxlength="${LIMITS.memo}"></textarea>
        </div>

        <div class="form-actions">
          <button type="submit" id="save" class="button button--primary" disabled>保存</button>
          <a class="button" href="${escapeHtml(store.getLastListHash())}">キャンセル</a>
        </div>
      </form>`;

    const form = container.querySelector('#recipe-form');
    const saveButton = container.querySelector('#save');
    const labelBox = container.querySelector('#f-labels');
    const ingredientBox = container.querySelector('#f-ingredients');
    const stepBox = container.querySelector('#f-steps');

    // ラベル：押して選ぶ
    const drawLabels = () => {
      labelBox.innerHTML =
        store.labels
          .map((label) => {
            const on = labelIds.includes(label.id);
            return `<button type="button" class="chip chip--${label.color} chip--toggle" data-label-id="${label.id}" aria-pressed="${on}">${on ? '✓ ' : ''}${escapeHtml(label.name)}</button>`;
          })
          .join('') +
        `<button type="button" class="link-button" data-unsupported="ラベルをその場で作る機能">＋新しく作る</button>`;
    };
    labelBox.addEventListener('click', (event) => {
      const button = event.target.closest('[data-label-id]');
      if (!button) return;
      const id = Number(button.dataset.labelId);
      labelIds = labelIds.includes(id) ? labelIds.filter((x) => x !== id) : [...labelIds, id];
      drawLabels();
      labelBox.querySelector(`[data-label-id="${id}"]`).focus();
    });
    drawLabels();

    // 材料と手順：最初は空の行が1つずつ
    const drawIngredients = setupRows(ingredientBox, container.querySelector('#add-ingredient'), {
      read: readIngredients,
      html: ingredientRowsHtml,
      empty: () => ({ name: '', amount: '' }),
      max: LIMITS.ingredientRows,
      what: '材料',
    });
    const drawSteps = setupRows(stepBox, container.querySelector('#add-step'), {
      read: readSteps,
      html: stepRowsHtml,
      empty: () => '',
      max: LIMITS.stepRows,
      what: '手順',
    });
    drawIngredients([{ name: '', amount: '' }]);
    drawSteps(['']);

    // 料理名が空の間は「保存」を押せない（R-01）
    form.elements.name.addEventListener('input', () => {
      saveButton.disabled = form.elements.name.value.trim() === '';
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const { errors, recipe } = validate(form, ingredientBox, stepBox, labelIds);
      showErrors(form, errors);
      if (!recipe) return;

      saveButton.disabled = true;
      saveButton.textContent = '保存中…';
      const saved = store.addRecipe(recipe);
      showToast('保存しました', { duration: 3000 });
      location.hash = `#/recipes/${saved.id}`;
    });

    form.elements.name.focus();
  }

  window.RecipeMock.views.form = renderForm;
})();
