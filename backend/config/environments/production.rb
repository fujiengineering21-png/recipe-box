require "active_support/core_ext/integer/time"
require "ipaddr"
require_relative "../../lib/middleware/loopback_only"

Rails.application.configure do
  # Settings specified here will take precedence over those in config/application.rb.

  # Code is not reloaded between requests.
  config.enable_reloading = false

  # Eager load code on boot for better performance and memory savings (ignored by Rake tasks).
  config.eager_load = true

  # Full error reports are disabled.
  config.consider_all_requests_local = false

  # Cache assets for far-future expiry since they are all digest stamped.
  config.public_file_server.headers = { "cache-control" => "public, max-age=#{1.year.to_i}" }

  # Enable serving of images, stylesheets, and JavaScripts from an asset server.
  # config.asset_host = "http://assets.example.com"

  # 公開デモ（AWS）は、今は http で開く（#48）
  # サーバーの起動の設定（infra/deploy/recipe-box-api.service）で RAILS_FORCE_SSL=false にする
  # "false" と書いたときだけ外す。何も書かない・書き間違いのときは、https を求める（Rails の標準のまま）
  force_ssl = ENV["RAILS_FORCE_SSL"] != "false"

  # Assume all access to the app is happening through a SSL-terminating reverse proxy.
  config.assume_ssl = force_ssl

  # Force all access to the app over SSL, use Strict-Transport-Security, and use secure cookies.
  config.force_ssl = force_ssl

  # Skip http-to-https redirect for the default health check endpoint.
  # config.ssl_options = { redirect: { exclude: ->(request) { request.path == "/up" } } }

  # Log to STDOUT with the current request id as a default log tag.
  config.log_tags = [ :request_id ]
  config.logger   = ActiveSupport::TaggedLogging.logger(STDOUT)

  # Change to "debug" to log everything (including potentially personally-identifiable information!).
  config.log_level = ENV.fetch("RAILS_LOG_LEVEL", "info")

  # Prevent health checks from clogging up the logs.
  config.silence_healthcheck_path = "/up"

  # Don't log any deprecations.
  config.active_support.report_deprecations = false

  # Replace the default in-process memory cache store with a durable alternative.
  # config.cache_store = :mem_cache_store

  # Enable locale fallbacks for I18n (makes lookups for any locale fall back to
  # the I18n.default_locale when a translation cannot be found).
  config.i18n.fallbacks = true

  # Do not dump schema after migrations.
  config.active_record.dump_schema_after_migration = false

  # Only use :id for inspections in production.
  config.active_record.attributes_for_inspect = [ :id ]

  # 公開デモでは、Rails に話しかけるのは、同じサーバーの Next.js だけ（#48）
  # ブラウザは Next.js にだけつなぐ。nginx も Rails へは中継しない
  # そのため、受け付ける住所の名前と、つないできた相手を、サーバーの中だけにする
  config.hosts = [ "localhost", IPAddr.new("127.0.0.1"), IPAddr.new("::1") ]

  # サーバーの外から来たものは、403 で断る（lib/middleware/loopback_only.rb）
  # 待ち受け先を 127.0.0.1 にしている（config/puma.rb）ので、2つめの守り
  config.middleware.insert_before 0, LoopbackOnly
end
