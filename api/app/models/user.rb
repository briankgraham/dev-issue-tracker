class User < ApplicationRecord
  ROLES = %w[viewer member admin].freeze

  has_many :assigned_issues, class_name: "Issue", foreign_key: :assignee_id, inverse_of: :assignee
  has_many :comments

  validates :name, presence: true
  validates :email, presence: true, uniqueness: { case_sensitive: false }
  validates :role, inclusion: { in: ROLES }

  def as_json(_options = nil)
    { id:, name:, email:, role: }
  end
end
