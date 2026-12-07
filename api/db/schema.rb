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

ActiveRecord::Schema[8.1].define(version: 2026_12_07_000008) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pg_trgm"

  create_table "comments", force: :cascade do |t|
    t.bigint "issue_id", null: false
    t.bigint "user_id", null: false
    t.text "body", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["issue_id"], name: "index_comments_on_issue_id"
    t.index ["user_id"], name: "index_comments_on_user_id"
    t.check_constraint "char_length(body) >= 1 AND char_length(body) <= 10000", name: "comments_body_length"
  end

  create_table "issue_events", force: :cascade do |t|
    t.bigint "issue_id", null: false
    t.bigint "user_id"
    t.string "action", null: false
    t.jsonb "details", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["issue_id", "created_at", "id"], name: "index_issue_events_on_issue_id_and_created_at_and_id"
    t.index ["user_id"], name: "index_issue_events_on_user_id"
    t.check_constraint "action::text = ANY (ARRAY['created'::character varying, 'updated'::character varying, 'comment_deleted'::character varying, 'deleted'::character varying, 'unarchived'::character varying]::text[])", name: "issue_events_action_allowed"
  end

  create_table "issues", force: :cascade do |t|
    t.bigint "project_id", null: false
    t.integer "number", null: false
    t.string "title", null: false
    t.text "description", default: "", null: false
    t.string "status", default: "open", null: false
    t.string "priority", default: "medium", null: false
    t.bigint "assignee_id"
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "deleted_at"
    t.index ["assignee_id"], name: "index_issues_on_assignee_id"
    t.index ["project_id", "number"], name: "index_issues_archived", where: "(deleted_at IS NOT NULL)"
    t.index ["project_id", "number"], name: "index_issues_on_project_id_and_number", unique: true
    t.index ["project_id", "status", "number"], name: "index_issues_kept_by_status", where: "(deleted_at IS NULL)"
    t.index ["title"], name: "index_issues_title_search", opclass: :gin_trgm_ops, where: "(deleted_at IS NULL)", using: :gin
    t.check_constraint "char_length(description) <= 20000", name: "issues_description_length"
    t.check_constraint "char_length(title::text) >= 1 AND char_length(title::text) <= 200", name: "issues_title_length"
    t.check_constraint "priority::text = ANY (ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying]::text[])", name: "issues_priority_allowed"
    t.check_constraint "status::text = ANY (ARRAY['open'::character varying, 'in_progress'::character varying, 'done'::character varying, 'canceled'::character varying]::text[])", name: "issues_status_allowed"
  end

  create_table "projects", force: :cascade do |t|
    t.string "key", null: false
    t.string "name", null: false
    t.integer "next_issue_number", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["key"], name: "index_projects_on_key", unique: true
    t.check_constraint "char_length(name::text) <= 100", name: "projects_name_length"
    t.check_constraint "key::text ~ '^[A-Z][A-Z0-9]{1,9}$'::text", name: "projects_key_format"
  end

  create_table "users", force: :cascade do |t|
    t.string "name", null: false
    t.string "email", null: false
    t.string "role", default: "member", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "lower((email)::text)", name: "index_users_on_lower_email", unique: true
    t.check_constraint "role::text = ANY (ARRAY['viewer'::character varying, 'member'::character varying, 'admin'::character varying]::text[])", name: "users_role_allowed"
  end

  add_foreign_key "comments", "issues"
  add_foreign_key "comments", "users"
  add_foreign_key "issue_events", "issues"
  add_foreign_key "issue_events", "users"
  add_foreign_key "issues", "projects"
  add_foreign_key "issues", "users", column: "assignee_id"
end
