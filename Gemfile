source "https://rubygems.org"

# github-pages disables local plugin discovery; explicitly load our safe, build-only generator.
gem "github-pages", group: :jekyll_plugins,
    require: ["github-pages", File.expand_path("_plugins/agentic_content", __dir__), File.expand_path("_plugins/homepage_discovery", __dir__), File.expand_path("_plugins/references", __dir__), File.expand_path("_plugins/background_passages", __dir__), File.expand_path("_plugins/guidance_indexes", __dir__)]
gem "webrick", "~> 1.7"
