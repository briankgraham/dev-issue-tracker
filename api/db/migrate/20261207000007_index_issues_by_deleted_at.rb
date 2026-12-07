class IndexIssuesByDeletedAt < ActiveRecord::Migration[8.1]
  # Concurrently, so writes are not blocked, which rules out a transaction.
  disable_ddl_transaction!

  def change
    # The status lists skip deleted issues, so their index leaves them out.
    add_index :issues, %i[project_id status number], where: "deleted_at IS NULL",
              name: "index_issues_kept_by_status", algorithm: :concurrently
    remove_index :issues, column: %i[project_id status number],
                 name: "index_issues_on_project_id_and_status_and_number", algorithm: :concurrently
    # The Archived tab. Only deleted rows, so it stays small.
    add_index :issues, %i[project_id number], where: "deleted_at IS NOT NULL",
              name: "index_issues_archived", algorithm: :concurrently
  end
end
