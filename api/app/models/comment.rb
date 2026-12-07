class Comment < ApplicationRecord
  MAX_BODY_LENGTH = 10_000

  # No `touch: true`: updating the issue would bump its lock_version and make
  # every open edit fail with a conflict.
  belongs_to :issue
  belongs_to :user

  normalizes :body, with: ->(body) { body.delete("\0").strip }

  validates :body, presence: true, length: { maximum: MAX_BODY_LENGTH }

  def as_json(_options = nil)
    { id:, body:, user: { id: user.id, name: user.name }, created_at: }
  end
end
