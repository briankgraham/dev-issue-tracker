class User < ApplicationRecord
  ROLES = %w[viewer member admin].freeze
  # Who may do what. Reading needs no entry: every signed-in user can.
  PERMISSIONS = {
    comment: %w[viewer member admin],
    write_issues: %w[member admin],
    manage_projects: %w[admin]
  }.freeze

  has_many :assigned_issues, class_name: "Issue", foreign_key: :assignee_id, inverse_of: :assignee
  has_many :comments

  validates :name, presence: true
  validates :email, presence: true, uniqueness: { case_sensitive: false }
  validates :role, inclusion: { in: ROLES }

  # fetch, so a misspelled permission raises instead of quietly saying no.
  def can?(permission)
    PERMISSIONS.fetch(permission).include?(role)
  end

  def as_json(_options = nil)
    { id:, name:, email:, role:, permissions: PERMISSIONS.keys.select { can?(it) } }
  end
end
