class User < ApplicationRecord
  ROLES = %w[viewer member admin].freeze
  # Who may do what. Reading needs no entry: every signed-in user can.
  PERMISSIONS = {
    comment: %w[viewer member admin],
    write_issues: %w[member admin],
    manage_projects: %w[admin],
    manage_users: %w[admin]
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

  # The roles this user may be given, so the UI never offers one that would be refused.
  def assignable_roles(admin_count)
    role == "admin" && admin_count == 1 ? %w[admin] : ROLES
  end

  # The only way the app changes a role. Every change locks the admin rows first,
  # so two demotions at once cannot both see another admin. In id order, so they
  # cannot deadlock. NO KEY: an admin can still be given a comment or an issue.
  # Returns the role the user had.
  def change_role!(new_role)
    transaction do
      admin_ids = User.where(role: "admin").order(:id).lock("FOR NO KEY UPDATE").pluck(:id)
      # Reload under the lock: the role loaded earlier may be out of date.
      lock!("FOR NO KEY UPDATE")
      previous = role
      self.role = new_role
      validate!
      if admin_ids == [ id ] && role != "admin"
        errors.add(:role, "can't change: this is the only admin")
        raise ActiveRecord::RecordInvalid, self
      end
      save!
      previous
    end
  end

  def as_json(_options = nil)
    { id:, name:, email:, role:, permissions: PERMISSIONS.keys.select { can?(it) } }
  end
end
