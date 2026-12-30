# Explicitly opted-in, reviewed background episodes; never expose legacy OCR indexes wholesale.
require 'json'
require 'digest'
require 'yaml'

module HanumanBackground
  class JsonPage < Jekyll::PageWithoutAFile
    def render_with_liquid?; false; end
    def output_ext; '.json'; end
  end

  class Generator < Jekyll::Generator
    safe true
    priority :high

    def generate(site)
      @site = site
      @base = site.config.fetch('baseurl', '').to_s.sub(%r{/$}, '')
      @origin = site.config.fetch('url', '').sub(%r{/$}, '') + @base
      @registry = {}
      search = []
      guidance_bundles = []
      references = site.data.fetch('references', {}).fetch('references', [])
      registry_path = File.join(site.source, 'data/puranic-references.yml')
      configs = File.file?(registry_path) ? YAML.safe_load(File.read(registry_path)) : {}
      configs.each do |key, config|
        next unless config['enabled'] == true && config['live'] == true

        index = YAML.safe_load(File.read(File.join(site.source, 'data/puranic-index', "#{key}.yml")))
        meta = index.fetch('_meta')
        reference = references.find { |r| r['id'] == key && r['status'] == 'in-use' }
        raise "Register live background source: #{key}" unless reference
        raw = File.read(File.join(site.source, 'data/sources', meta.fetch('source_file')))
        raise "Review changed background source: #{key}" unless Digest::SHA256.hexdigest(raw) == meta.fetch('source_sha256')
        lines = raw.lines.map(&:chomp)
        episodes = index.fetch('episodes')
        raise "Invalid background episode IDs: #{key}" unless episodes.map { |e| e['id'] }.uniq.size == episodes.size &&
          episodes.all? { |e| e['id'].match?(%r{\A[a-z][a-z0-9-]+\z}) }
        base = "/background/#{key}/"
        @registry[key] = { 'enabled' => true, 'source_kind' => 'background', 'permalink_base' => base,
                           'name_en' => reference.dig('title', 'en'), 'name_hi' => reference.dig('title', 'hi'),
                           'episode_ids' => episodes.map { |e| e['id'] } }
        rows = episodes.map do |episode|
          citation = episode.fetch('source')
          section = meta.fetch('sections').find { |s| s['url'] == citation['url'] }
          raise 'Background citation outside reviewed source' unless section &&
            %w[line_start line_end].all? { |field| citation[field] == section[field] }
          original = lines[(section.fetch('line_start') - 1)..(section.fetch('line_end') - 1)].join("\n")
          raise 'Background evidence or section changed' unless original.include?(episode.fetch('evidence')) &&
            Digest::SHA256.hexdigest(original) == section.fetch('sha256')
          url = base + episode.fetch('id') + '/'
          row = { 'record_type' => 'background', 'collection' => key, 'url' => @base + url,
                  'collection_name_en' => reference.dig('title', 'en'), 'collection_name_hi' => reference.dig('title', 'hi'),
                  'collection_icon' => '📚', 'title_en' => episode.dig('title', 'en'), 'title_hi' => episode.dig('title', 'hi'),
                  'story_en' => episode.fetch('summary_en'), 'story_hi' => episode.fetch('summary_hi'),
                  'original_en' => episode.fetch('evidence') }
          page(url, 'background', { 'episode' => episode, 'original' => original, 'source_key' => key,
                                    'source_title' => reference.fetch('title'), 'title' => episode.dig('title', 'en') })
          %w[en hi].each do |lang|
            record = { 'schema_version' => '1.0', 'type' => 'background', 'id' => "background/#{key}/#{episode['id']}",
                       'collection' => key, 'language' => lang, 'canonical_url' => @origin + url,
                       'label' => "#{reference.dig('title', lang)} · #{citation['sarga']}",
                       'summary' => episode.fetch("summary_#{lang}"), 'original_excerpt' => episode.fetch('evidence'),
                       'source_url' => citation['url'], 'source_sha256' => meta['source_sha256'] }
            json("/assets/data/background/#{lang}/#{key}/#{episode['id']}.json", record)
          end
          row
        end
        search.concat(rows)
        bundle = { 'entries' => rows, 'embeddings' => vectors(config, index) }
        json("/assets/data/background/#{key}.json", bundle)
        guidance_bundles << bundle
        page(base, 'background-index', { 'title' => reference.dig('title', 'en'), 'source_title' => reference['title'],
                                        'source_key' => key, 'episodes' => episodes })
      end
      site.data['guidance_background_collections'] = @registry
      site.data['guidance_collections'] = site.data.fetch('collections', {}).merge(@registry)
      site.data['guidance_background_bundles'] = guidance_bundles
      json('/assets/data/background-search.json', search)
    end

    def vectors(config, index)
      config.fetch('live_embeddings').map do |profile|
        data = JSON.parse(File.read(File.join(@site.source, profile.fetch('path'))))
        raise 'Background embedding model/source mismatch' unless data['model'] == profile['model'] &&
          data['source_sha256'] == index.dig('_meta', 'source_sha256') &&
          data.fetch('episodes').map { |e| e['id'] } == index.fetch('episodes').map { |e| e['id'] }
        data['episodes'].zip(index['episodes']).each do |vector, episode|
          input = "#{episode['summary_en']} #{episode['summary_hi']}".strip
          raise 'Stale or invalid background vector' unless vector['input_sha256'] == Digest::SHA256.hexdigest(input) &&
            vector['embedding'].size == profile.fetch('dimensions') && vector['embedding'].all? { |v| v.is_a?(Numeric) && v.finite? }
        end
        profile.slice('provider', 'model', 'dimensions').merge('episodes' => data['episodes'])
      end
    end

    def json(url, data)
      page = JsonPage.new(@site, @site.source, File.dirname(url).sub(%r{\A/}, ''), File.basename(url))
      page.content = JSON.generate(data)
      @site.pages << page
    end

    def page(url, layout, data)
      page = Jekyll::PageWithoutAFile.new(@site, @site.source, url.sub(%r{\A/}, ''), 'index.html')
      page.data.merge!(data.merge('layout' => layout, 'sitemap' => true))
      @site.pages << page
    end
  end
end
