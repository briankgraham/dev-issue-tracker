class Project < ApplicationRecord
  # Route constraints may not contain anchors, so the unanchored form is separate.
  KEY_FORMAT_IN_URL = /[A-Z][A-Z0-9]{1,9}/
  KEY_FORMAT = /\A#{KEY_FORMAT_IN_URL}\z/
  # An issue name such as WEB-12, in any case. The number may be only its first
  # digits, or left out. Numbers never start with 0.
  ISSUE_NAME_FORMAT = /\A(#{KEY_FORMAT_IN_URL.source})-([1-9]\d{0,8})?\z/i
  MAX_NAME_LENGTH = 100

  has_many :issues

  # Postgres cannot store NUL bytes; drop them rather than fail with a 500.
  normalizes :name, with: ->(name) { name.delete("\0").strip }

  # Keys appear in URLs and issue names (WEB-12), so they never change.
  attr_readonly :key

  validates :key, presence: true,
                  format: { with: KEY_FORMAT, message: "must be 2-10 capital letters or digits, starting with a letter", allow_blank: true }
  # Queries the database, so only for a well-formed key.
  validates :key, uniqueness: true, if: -> { key&.match?(KEY_FORMAT) }
  validates :name, presence: true, length: { maximum: MAX_NAME_LENGTH }

  # Takes the next issue number for a project. Must run inside the transaction
  # that inserts the issue: the UPDATE locks the project row until commit, so
  # concurrent creates in one project queue up, and a rollback returns the number.
  def self.claim_issue_number(project_id)
    with_connection do |connection|
      # exec_query, not select_value: the query cache must never answer this.
      connection.exec_query(
        "UPDATE projects SET next_issue_number = next_issue_number + 1 WHERE id = $1 RETURNING next_issue_number - 1",
        "Claim issue number",
        [ project_id ]
      ).rows.dig(0, 0)
    end
  end

  def as_json(_options = nil)
    { id:, key:, name: }
  end
end
