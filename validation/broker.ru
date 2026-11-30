gem "pact_broker", "2.125.0"
require "pact_broker"
require "sequel"

run PactBroker::App.new { |config|
  config.database_connection = Sequel.sqlite(File.join(ENV.fetch("ROLLBACK_VALIDATION_RUNTIME"), "broker.sqlite3"), max_connections: 1, encoding: "utf8")
  config.seed_example_data = false
}
