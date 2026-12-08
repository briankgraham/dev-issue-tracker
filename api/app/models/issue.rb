class Issue < ApplicationRecord
  # A deleted issue is read-only until unarchived.
  Archived = Class.new(StandardError)

  STATUSES = %w[open in_progress done canceled].freeze
  PRIORITIES = %w[low medium high].freeze
  MAX_DESCRIPTION_LENGTH = 20_000
  # Shorter words give the trigram index nothing to look up.
  MIN_SEARCH_WORD = 3
  MAX_SEARCH_LENGTH = 100
  # Kept in history with the old and new value. The description is only noted as changed.
  RECORDED_VALUES = %w[title status priority].freeze

  belongs_to :project
  belongs_to :assignee, class_name: "User", optional: true
  has_many :comments
  has_many :events, class_name: "IssueEvent"

  normalizes :title, with: ->(title) { title.delete("\0").strip }
  normalizes :description, with: ->(text) { text.to_s.delete("\0") }, apply_to_nil: true

  attr_readonly :project_id, :number

  # Deleting only hides: the row stays, and keeps its number. Named scopes rather
  # than a default_scope, so each read says which issues it means.
  scope :kept, -> { where(deleted_at: nil) }
  scope :archived, -> { where.not(deleted_at: nil) }
  # Deleted issues do not exist for anyone who could not bring them back.
  scope :visible_to, ->(user) { user.can?(:delete_issues) ? all : kept }

  # Search: every word somewhere in the title, in any order and any case; or the
  # issues the text names: "WEB-" is the project's, "WEB-1" those numbered 1, 10-19,
  # 100-199 and so on.
  def self.matching(text)
    in_title = text.split.reduce(all) do |scope, word|
      # "%" and "_" typed by a person mean themselves.
      scope.where(arel_table[:title].matches("%#{sanitize_sql_like(word)}%"))
    end
    named, _exact = named_by(text)
    named ? in_title.or(all.where(named)) : in_title
  end

  # The exact name first, then the others named, then the most recently updated.
  def self.best_first(text)
    scope = named_by(text).to_a.compact.reduce(all) do |ordered, condition|
      ordered.order(Arel::Nodes::Grouping.new(condition).desc)
    end
    scope.order(updated_at: :desc, id: :desc)
  end

  # Two conditions, for the issues named and for the exact one (nil without a number);
  # or nil. The project is looked up first so that both halves of the OR are on
  # issues, where each can use an index.
  def self.named_by(text)
    key, number = text.match(Project::ISSUE_NAME_FORMAT)&.captures
    project_id = key && Project.where(key: key.upcase).pick(:id)
    return unless project_id

    in_project = arel_table[:project_id].eq(project_id)
    return [ in_project, nil ] unless number

    starting = number_ranges(number.to_i).map { arel_table[:number].between(it) }.reduce(:or)
    [ in_project.and(starting), in_project.and(arel_table[:number].eq(number.to_i)) ]
  end
  private_class_method :named_by

  # The numbers that start with these digits, as ranges an index can search:
  # 1 gives 1, 10..19, 100..199 up to nine digits.
  def self.number_ranges(start)
    (0..8).map { 10**it }.take_while { start * it <= 999_999_999 }
          .map { (start * it)..((start + 1) * it - 1) }
  end
  private_class_method :number_ranges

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

  def archive!(by:)
    set_deleted_at(Time.current, "deleted", by)
  end

  def unarchive!(by:)
    set_deleted_at(nil, "unarchived", by)
  end

  def refuse_if_archived!
    raise Archived if deleted_at
  end

  def as_json(_options = nil)
    {
      id:, number:, title:, description:, status:, priority:,
      assignee: assignee && { id: assignee.id, name: assignee.name },
      lock_version:, created_at:, updated_at:, deleted_at:
    }
  end

  def as_search_result
    { id:, number:, title:, status:, priority:, project: project.as_json }
  end

  private
    # Locks and rereads the row, so a repeat changes and records nothing. The save
    # bumps lock_version, so an edit already open gets a 409 instead of landing.
    def set_deleted_at(time, action, by)
      with_lock do
        next if deleted_at.nil? == time.nil?

        update!(deleted_at: time)
        events.create!(user: by, action: action)
      end
    end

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
