# API docs at /api-docs, from openapi/openapi.yaml. Development and test only:
# production does not install these gems.
if Rails.env.local?
  Rswag::Api.configure do |config|
    # Everything in this folder is served, so only the spec belongs in it.
    config.openapi_root = Rails.root.join("openapi").to_s
  end

  Rswag::Ui.configure do |config|
    config.openapi_endpoint "/api-docs/spec/openapi.yaml", "DevTrack API"
    config.config_object.merge!(
      persistAuthorization: true, # the chosen user survives a reload
      validatorUrl: nil # never send the spec to the online validator
    )
  end
end
