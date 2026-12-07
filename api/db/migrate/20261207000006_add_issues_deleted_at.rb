class AddIssuesDeletedAt < ActiveRecord::Migration[8.1]
  def change
    # Null means not deleted. Adding a nullable column does not rewrite the table.
    add_column :issues, :deleted_at, :datetime
  end
end
