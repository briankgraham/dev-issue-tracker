# One line of an issue's history. Written with the change it describes, never edited.
class IssueEvent < ApplicationRecord
  belongs_to :issue
  belongs_to :user, optional: true

  def readonly?
    persisted?
  end

  def as_json(_options = nil)
    { id:, action:, details:, user: user && { id: user.id, name: user.name }, created_at: }
  end
end
