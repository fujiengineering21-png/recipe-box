# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_21_120000) do
  create_table "categories", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.string "name", limit: 20, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_categories_on_name", unique: true
  end

  create_table "ingredients", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.bigint "recipe_id", null: false
    t.integer "position", limit: 2, null: false
    t.string "name", limit: 30, null: false
    t.string "amount", limit: 20
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["recipe_id"], name: "index_ingredients_on_recipe_id"
  end

  create_table "labels", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.string "name", limit: 20, null: false
    t.string "color", limit: 10, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_labels_on_name", unique: true
    t.check_constraint "`color` in (_utf8mb4'green',_utf8mb4'yellow',_utf8mb4'orange',_utf8mb4'red',_utf8mb4'purple',_utf8mb4'blue')", name: "labels_color_check"
  end

  create_table "recipe_labels", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.bigint "recipe_id", null: false
    t.bigint "label_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["label_id"], name: "index_recipe_labels_on_label_id"
    t.index ["recipe_id", "label_id"], name: "index_recipe_labels_on_recipe_id_and_label_id", unique: true
  end

  create_table "recipes", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.string "name", limit: 50, null: false
    t.integer "servings", limit: 1
    t.bigint "category_id"
    t.boolean "favorite", default: false, null: false
    t.string "url", limit: 2000
    t.string "memo", limit: 2000
    t.string "impression", limit: 2000
    t.date "last_cooked_on"
    t.integer "cooked_count", limit: 2, default: 0, null: false
    t.datetime "edited_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_recipes_on_category_id"
    t.check_constraint "(`servings` is null) or (`servings` between 1 and 20)", name: "recipes_servings_check"
    t.check_constraint "`cooked_count` between 0 and 999", name: "recipes_cooked_count_check"
  end

  create_table "steps", charset: "utf8mb4", collation: "utf8mb4_general_ci", force: :cascade do |t|
    t.bigint "recipe_id", null: false
    t.integer "position", limit: 2, null: false
    t.string "body", limit: 500, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["recipe_id"], name: "index_steps_on_recipe_id"
  end

  add_foreign_key "ingredients", "recipes", on_delete: :cascade
  add_foreign_key "recipe_labels", "labels", on_delete: :cascade
  add_foreign_key "recipe_labels", "recipes", on_delete: :cascade
  add_foreign_key "recipes", "categories", on_delete: :nullify
  add_foreign_key "steps", "recipes", on_delete: :cascade
end
