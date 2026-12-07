class Issue < ApplicationRecord
  STATUSES = %w[open in_progress done canceled].freeze
  PRIORITIES = %w[low medium high].freeze
  MAX_DESCRIPTION_LENGTH = 20_000
  # Kept in history with the old and new value. The description is only noted as changed.
  RECORDED_VALUES = %w[title status priority].freeze

  belongs_to :project
  belongs_to :assignee, class_name: "User", optional: true
  has_many :comments
  has_many :events, class_name: "IssueEvent"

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

  # How the app creates and edits issues. The change and its history line are one
  # transaction: neither can exist without the other.
  def save_with_history!(by:)
    transaction do
      creating = new_record?
      save!
      if creating
        events.create!(user: by, action: "created", created_at: created_at)
      elsif (details = history_details).any?
        events.create!(user: by, action: "updated", details: details)
      end
    end
    self
  end

  def as_json(_options = nil)
    {
      id:, number:, title:, description:, status:, priority:,
      assignee: assignee && { id: assignee.id, name: assignee.name },
      lock_version:, created_at:, updated_at:
    }
  end

  private
    # What the last save changed. Names are stored as they were at the time.
    def history_details
      details = saved_changes.slice(*RECORDED_VALUES).transform_values { |from, to| { from:, to: } }
      details["description"] = {} if saved_change_to_description?
      if saved_change_to_assignee_id?
        from, to = saved_change_to_assignee_id.map { it && User.find(it).name }
        details["assignee"] = { from:, to: }
      end
      details
    end

    # Checks what was sent, not the cast value: Rails reads "abc" as nil (which
    # would unassign) and "12abc" as 12.
    def assignee_is_a_known_user
      sent = assignee_id_before_type_cast
      return if sent.nil? || sent == ""

      errors.add(:assignee, "is not a known user") unless sent.to_s.match?(/\A\d+\z/) && assignee
    end
end
