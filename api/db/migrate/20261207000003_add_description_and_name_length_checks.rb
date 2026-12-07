class AddDescriptionAndNameLengthChecks < ActiveRecord::Migration[8.1]
  def change
    add_check_constraint :issues, "char_length(description) <= 20000", name: "issues_description_length"
    add_check_constraint :projects, "char_length(name) <= 100", name: "projects_name_length"
  end
end
