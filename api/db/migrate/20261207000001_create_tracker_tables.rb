class CreateTrackerTables < ActiveRecord::Migration[8.1]
  def change
    create_table :users do |t|
      t.string :name, null: false
      t.string :email, null: false
      t.string :role, null: false, default: "member"
      t.timestamps

      t.index "lower(email)", unique: true, name: "index_users_on_lower_email"
      t.check_constraint "role IN ('viewer', 'member', 'admin')", name: "users_role_allowed"
    end

    create_table :projects do |t|
      t.string :key, null: false
      t.string :name, null: false
      t.integer :next_issue_number, null: false, default: 1
      t.timestamps

      t.index :key, unique: true
      t.check_constraint "key ~ '^[A-Z][A-Z0-9]{1,9}$'", name: "projects_key_format"
    end

    create_table :issues do |t|
      # No single-column index: the (project_id, number) index below covers it.
      t.references :project, null: false, foreign_key: true, index: false
      t.integer :number, null: false
      t.string :title, null: false
      t.text :description, null: false, default: ""
      t.string :status, null: false, default: "open"
      t.string :priority, null: false, default: "medium"
      t.references :assignee, foreign_key: { to_table: :users }
      t.integer :lock_version, null: false, default: 0
      t.timestamps

      t.index %i[project_id number], unique: true
      t.check_constraint "char_length(title) BETWEEN 1 AND 200", name: "issues_title_length"
      t.check_constraint "status IN ('open', 'in_progress', 'done', 'canceled')", name: "issues_status_allowed"
      t.check_constraint "priority IN ('low', 'medium', 'high')", name: "issues_priority_allowed"
    end

    create_table :comments do |t|
      t.references :issue, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true
      t.text :body, null: false
      t.timestamps
    end
  end
end
