require_relative "boot"

require "rails"
# Pick the frameworks you want:
require "active_model/railtie"
# require "active_job/railtie"
require "active_record/railtie"
# require "active_storage/engine"
require "action_controller/railtie"
# require "action_mailer/railtie"
# require "action_mailbox/engine"
# require "action_text/engine"
require "action_view/railtie"
# require "action_cable/engine"
# require "rails/test_unit/railtie"

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)

module Backend
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.1

    # Please, add to the `ignore` list any other `lib` subdirectories that do
    # not contain `.rb` files, or that should not be reloaded or eager loaded.
    # Common ones are `templates`, `generators`, or `middleware`, for example.
    # lib/middleware is required by hand (config/environments/personal.rb), so Zeitwerk skips it.
    config.autoload_lib(ignore: %w[assets tasks middleware])

    # Configuration for the application, engines, and railties goes here.
    #
    # These settings can be overridden in specific environments using the files
    # in config/environments, which are processed later.
    #
    # Show times in Japan time. The database keeps UTC (docs/技術スタック.md, section 5).
    config.time_zone = "Tokyo"
    # Show error messages in Japanese (R-04, R-05, R-08). Translations come from rails-i18n.
    config.i18n.available_locales = [ :ja ]
    config.i18n.default_locale = :ja
    # Real recipes live in "personal" (docs/機能一覧.md F-61, R-40).
    # Rails refuses db:drop, db:reset, db:schema:load and db:truncate_all there, like production.
    # Never bypass this with DISABLE_DATABASE_ENVIRONMENT_CHECK.
    config.active_record.protected_environments = %w[production personal]
    # config.eager_load_paths << Rails.root.join("extras")

    # Only loads a smaller set of middleware suitable for API only apps.
    # Middleware like session, flash, cookies can be added back manually.
    # Skip views, helpers and assets when generating a new resource.
    config.api_only = true
  end
end
