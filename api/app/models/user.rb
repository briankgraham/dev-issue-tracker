class User < ApplicationRecord
  # The person asking is no longer allowed to.
  NotAllowed = Class.new(StandardError)

  ROLES = %w[viewer member admin].freeze
  # Who may do what. Reading needs no entry: every signed-in user can.
  PERMISSIONS = {
    comment: %w[viewer member admin],
    delete_comments: %w[admin],
    write_issues: %w[member admin],
    manage_projects: %w[admin],
    manage_users: %w[admin],
    view_history: %w[admin],
    delete_issues: %w[admin]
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

  # The only way the app changes a role. Changes take one shared lock, so they run
  # one at a time and each sees what the one before it committed. Held until the
  # transaction ends. Returns the role the user had.
  def change_role!(new_role, by:)
    transaction do
      self.class.lease_connection.execute("SELECT pg_advisory_xact_lock(hashtext('users.role'))")
      # Uncached: the request has already loaded these rows, possibly before a
      # change that this one waited for.
      User.uncached do
        raise NotAllowed unless User.find(by.id).can?(:manage_users)

        reload
        previous = role
        self.role = new_role
        validate!
        if previous == "admin" && role != "admin" && !User.where(role: "admin").where.not(id: id).exists?
          errors.add(:role, "can't change: this is the only admin")
          raise ActiveRecord::RecordInvalid, self
        end
        save!
        previous
      end
    end
  end

  def as_json(_options = nil)
    { id:, name:, email:, role:, permissions: PERMISSIONS.keys.select { can?(it) } }
  end
end
