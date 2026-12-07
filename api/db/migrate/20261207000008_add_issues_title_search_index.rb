class AddIssuesTitleSearchIndex < ActiveRecord::Migration[8.1]
  # Concurrently, so writes are not blocked, which rules out a transaction.
  disable_ddl_transaction!

  def change
    # Ships with Postgres. It indexes the three-character pieces of a string, so
    # ILIKE '%ogi%' no longer reads every row.
    enable_extension "pg_trgm"
    # Search never shows deleted issues, so the index leaves them out.
    add_index :issues, :title, using: :gin, opclass: :gin_trgm_ops, where: "deleted_at IS NULL",
              name: "index_issues_title_search", algorithm: :concurrently
  end
end
