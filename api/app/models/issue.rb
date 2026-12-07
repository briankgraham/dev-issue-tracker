class Issue < ApplicationRecord
  STATUSES = %w[open in_progress done canceled].freeze
  PRIORITIES = %w[low medium high].freeze
  MAX_DESCRIPTION_LENGTH = 20_000

  belongs_to :project
  belongs_to :assignee, class_name: "User", optional: true
  has_many :comments

  normalizes :title, with: ->(title) { title.delete("\0").strip }
  normalizes :description, with: ->(text) { text.to_s.delete("\0") }, apply_to_nil: true

  attr_readonly :project_id, :number

  validates :title, presence: true, length: { maximum: 200 }
  validates :description, length: { maximum: MAX_DESCRIPTION_LENGTH }
  validates :status, inclusion: { in: STATUSES }
  validates :priority, inclusion: { in: PRIORITIES }
  validate :assignee_is_a_known_user

  # Runs after validation and inside the save transaction.
  before_create { self.number = Project.claim_issue_number(project_id) }

  def as_json(_options = nil)
    {
      id:, number:, title:, description:, status:, priority:,
      assignee: assignee && { id: assignee.id, name: assignee.name },
      lock_version:, created_at:, updated_at:
    }
  end

  private
    # Checks what was sent, not the cast value: Rails reads "abc" as nil (which
    # would unassign) and "12abc" as 12.
    def assignee_is_a_known_user
      sent = assignee_id_before_type_cast
      return if sent.nil? || sent == ""

      errors.add(:assignee, "is not a known user") unless sent.to_s.match?(/\A\d+\z/) && assignee
    end
end
