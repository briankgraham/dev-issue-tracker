class AddCommentBodyLengthCheck < ActiveRecord::Migration[8.1]
  def change
    add_check_constraint :comments, "char_length(body) BETWEEN 1 AND 10000", name: "comments_body_length"
  end
end
