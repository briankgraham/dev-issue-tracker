class AddIssuesStatusIndex < ActiveRecord::Migration[8.1]
  # A plain CREATE INDEX blocks writes to the table while it builds. Building
  # concurrently does not, but cannot run inside a transaction.
  disable_ddl_transaction!

  def change
    add_index :issues, %i[project_id status number], algorithm: :concurrently
  end
end
