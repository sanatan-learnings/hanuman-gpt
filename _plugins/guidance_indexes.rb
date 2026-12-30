require 'json'

module HanumanGuidanceIndexes
  # The bilingual indexes remain the generation and evaluation format.
  # Split them during the site build so the browser never needs both languages.
  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      @site = site
      providers = site.data.fetch('embedding-providers', {})
      site.data.fetch('embedding-indexes', {}).each_value do |profile|
        provider = providers.fetch(profile.fetch('provider'))
        next if provider.dig('availability', 'selectable') == false

        split_index(profile)
      end
    end

    def split_index(profile)
      index_path = profile.fetch('index_path')
      manifest = read_json(index_path)
      entries = manifest['files'] || manifest.fetch('collections')
      raise "Empty Guidance index #{index_path}" if entries.empty?
      identity = profile.slice('provider', 'model', 'dimensions')
      shards = %w[en hi].to_h { |lang| [lang, []] }
      entries.each do |entry|
        url = entry.fetch('path')
        url = File.join(File.dirname(index_path), url) unless url.start_with?('/')
        payload = read_json(url)
        raise "Guidance index profile mismatch: #{url}" unless payload.slice(*identity.keys) == identity

        shards.each do |lang, files|
          verses = payload.fetch('verses').fetch(lang)
          raise "Guidance index count mismatch: #{url} (#{lang})" unless verses.size == entry.fetch('counts').fetch(lang)

          path = localized_path(url, lang)
          files << { 'path' => path, 'collection' => entry['collection'] || payload['collection'], 'count' => verses.size }
          write_json(path, identity.merge('language' => lang, 'verses' => verses))
        end
      end
      shards.each do |lang, files|
        write_json(localized_path(index_path, lang),
                   identity.merge('language' => lang, 'files' => files, 'background' => background(identity, lang)))
      end
    end

    def background(identity, lang)
      @site.data.fetch('guidance_background_bundles', []).map do |bundle|
        profile = bundle.fetch('embeddings').find { |entry| entry.slice(*identity.keys) == identity }
        raise "Missing background vectors for #{identity['model']}" unless profile

        base = @site.config.fetch('baseurl', '').to_s
        entries = bundle.fetch('entries').map do |row|
          row.slice('collection', 'original_en', "title_#{lang}", "story_#{lang}")
             .merge('url' => row.fetch('url').delete_prefix(base))
        end
        { 'entries' => entries, 'embeddings' => [profile] }
      end
    end

    def localized_path(path, lang)
      path.sub(/\.json\z/, ".#{lang}.json")
    end

    def read_json(path)
      JSON.parse(File.read(File.join(@site.source, path.delete_prefix('/'))))
    end

    def write_json(url, data)
      page = HanumanBackground::JsonPage.new(@site, @site.source, File.dirname(url).delete_prefix('/'), File.basename(url))
      page.content = JSON.generate(data)
      @site.pages << page
    end
  end
end
