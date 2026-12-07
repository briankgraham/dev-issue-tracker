require "json"

# Rack app that Rails calls for any unhandled exception. Rails puts the HTTP
# status it chose in PATH_INFO ("/404", "/500", ...). Exception messages are
# deliberately not echoed to the client; they are in the server log.
module JsonErrors
  MESSAGES = {
    400 => [ "bad_request", "The request could not be parsed" ],
    404 => [ "not_found", "Resource not found" ],
    500 => [ "internal_error", "Something went wrong" ]
  }.freeze

  # The one error shape. Controllers use this too. The request ID is the tag on
  # every log line for the request, so an error someone reports can be looked up.
  def self.payload(code, message, details = {}, request_id:)
    { error: { code: code, message: message, details: details, request_id: request_id } }
  end

  def self.call(env)
    status = env["PATH_INFO"].delete_prefix("/").to_i
    code, message = MESSAGES.fetch(status) { [ "error", "Request failed" ] }
    body = JSON.generate(payload(code, message, request_id: env["action_dispatch.request_id"]))

    [ status, { "content-type" => "application/json; charset=utf-8" }, [ body ] ]
  end
end
