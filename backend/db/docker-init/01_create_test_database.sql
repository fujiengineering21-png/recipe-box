-- 最初の起動の時だけ動く（データが空の時）
-- テスト用の DB を作り、アプリ専用の利用者が使えるようにする
-- 開発用の DB と利用者は、compose.yaml の設定で作られる
CREATE DATABASE IF NOT EXISTS recipe_box_test
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

GRANT ALL PRIVILEGES ON recipe_box_test.* TO 'recipe_box'@'%';
