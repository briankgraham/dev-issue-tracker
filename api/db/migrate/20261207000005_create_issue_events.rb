class CreateIssueEvents < ActiveRecord::Migration[8.1]
  def change
    create_table :issue_events do |t|
      t.references :issue, null: false, foreign_key: true, index: false
      # Null when no signed-in person did it: older issues and scripts.
      t.references :user, foreign_key: true
      t.string :action, null: false
      t.jsonb :details, null: false, default: {}
      t.datetime :created_at, null: false
    end
    add_index :issue_events, %i[issue_id created_at id]
    add_check_constraint :issue_events,
                         "action IN ('created', 'updated', 'comment_deleted', 'deleted', 'unarchived')",
                         name: "issue_events_action_allowed"

    # Issues that already exist: when they were created is known, by whom is not.
    reversible do |direction|
      direction.up do
        execute <<~SQL
          INSERT INTO issue_events (issue_id, action, created_at)
          SELECT id, 'created', created_at FROM issues
        SQL
      end
    end
  end
end
