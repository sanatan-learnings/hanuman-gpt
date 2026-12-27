# Availability is computed from published pages and local assets on every build.
require 'json'
require 'yaml'
require 'date'

module HomepageDiscovery
  AUDIO_COLLECTIONS = %w[hanuman-chalisa sundar-kaand bajrang-baan hanuman-bahuk sankat-mochan-hanumanashtak].freeze
  BASIC = %w[original roman translation_en translation_hi].freeze

  class DataPage < Jekyll::PageWithoutAFile
    def render_with_liquid?; false; end
    def output_ext; '.json'; end
  end

  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      @site = site
      @base = site.config.fetch('baseurl', '').to_s.sub(%r{/$}, '')
      collections = site.data.fetch('collections', {}).select { |_, value| value['enabled'] == true }
      docs = site.collections.fetch('verses').docs.select { |doc| published?(doc) && doc.data['layout'] == 'verse' && collections.key?(doc.data['collection_key']) }
      readings = {}
      coverage = collections.to_h do |key, config|
        selected = docs.select { |doc| doc.data['collection_key'] == key }
        selected.each do |doc|
          entry = reading(doc, config['name_en'], config['name_hi'])
          readings[entry['path']] = entry
        end
        [key, collection(key, config, selected)]
      end
      guide = site.data.fetch('chalisa-learning', {})
      site.collections.fetch('learning').docs.select { |doc| published?(doc) }.each do |doc|
        next unless guide.fetch('chapters', []).any? { |chapter| chapter['number'] == doc.data['part'] && chapter['status'] == 'published' }
        entry = reading(doc, 'Learn · Hanuman Guide', 'सीखें · हनुमान गाइड').merge('english_only' => true)
        doc.data['reading_entry'] = entry
        readings[entry['path']] = entry
      end
      site.data['homepage_coverage'] = coverage
      page = DataPage.new(site, site.source, 'assets/data', 'homepage-discovery.json')
      page.content = JSON.generate({ 'version' => 1, 'collections' => coverage, 'readings' => readings })
      page.data['layout'] = nil
      site.pages << page
    end

    private

    def published?(doc)
      doc.data['published'] != false && doc.data['draft'] != true && doc.date <= @site.time
    end

    def present?(value)
      case value
      when String then !value.strip.empty?
      when Hash, Array then value.any? { |item| present?(item.is_a?(Array) ? item.last : item) }
      else false
      end
    end

    def localized(value, lang)
      value.is_a?(Hash) ? value[lang] : nil
    end

    def asset?(path)
      return false unless path.is_a?(String) && path.start_with?('/') && !path.start_with?('//')
      file = File.expand_path(path.delete_prefix('/'), @site.source)
      return false unless file.start_with?(@site.source + '/') && File.file?(file) && File.size?(file)
      File.realpath(file).start_with?(File.realpath(@site.source) + '/')
    end

    def reading(doc, context_en, context_hi)
      entry = { 'path' => @base + doc.url, 'title_en' => doc.data['title_en'] || doc.data['title'],
                'title_hi' => doc.data['title_hi'] || doc.data['title_en'] || doc.data['title'],
                'context_en' => context_en, 'context_hi' => context_hi }
      doc.data['reading_entry'] = entry
      entry
    end

    def collection(key, config, docs)
      path = %w[yml yaml].map { |extension| File.join(@site.source, 'data/verses', "#{key}.#{extension}") }.find { |file| File.file?(file) }
      canonical = path ? (YAML.safe_load_file(path, permitted_classes: [Date, Time], aliases: true) || {}) : {}
      sequence = canonical.fetch('_meta', {}).fetch('sequence', [])
      total = sequence.empty? ? config['canonical_entries'] : sequence.size
      ids = docs.map(&:basename_without_ext)
      completed = !sequence.empty? ? (sequence - ids).empty? && (ids - sequence).empty? : total.is_a?(Integer) && docs.size == total
      counts = (%w[reading audio images meaning_en meaning_hi] + BASIC).to_h { |feature| [feature, 0] }
      gaps = BASIC.to_h { |feature| [feature, []] }
      docs.each do |doc|
        data = doc.data
        features = {
          'original' => present?(data['devanagari']), 'roman' => present?(data['transliteration']),
          'translation_en' => present?(localized(data['literal_translation'], 'en')),
          'translation_hi' => present?(localized(data['literal_translation'], 'hi')),
          'meaning_en' => present?(localized(data['interpretive_meaning'], 'en')),
          'meaning_hi' => present?(localized(data['interpretive_meaning'], 'hi')),
          'images' => asset?(data['image']),
          'audio' => data['audio_available'] != false && AUDIO_COLLECTIONS.include?(key) && %w[full slow].any? { |speed| asset?("/audio/#{key}/#{doc.basename_without_ext}-#{speed}.mp3") }
        }
        features['reading'] = BASIC.all? { |feature| features[feature] }
        features.each { |feature, available| counts[feature] += 1 if available }
        BASIC.each { |feature| gaps[feature] << doc.basename_without_ext unless features[feature] }
      end
      { 'published' => docs.size, 'canonical' => total, 'complete' => completed,
        'counts' => counts, 'basic_support_gaps' => gaps }
    end
  end
end
