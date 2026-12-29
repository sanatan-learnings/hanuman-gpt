# Build-time bibliography from the maintained registry and pinned, published Learn chapters.
require 'nokogiri'
require 'uri'

module HanumanReferences
  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      return unless site.data.key?('references')

      registry = site.data.fetch('references').fetch('references')
      collections = site.data.fetch('collections', {}).select { |_, config| config['enabled'] == true }
      missing = collections.keys - registry.map { |reference| reference['collection'] }.compact
      raise Jekyll::Errors::FatalException, "Add source records for: #{missing.join(', ')}" unless missing.empty?

      names = registry.map { |reference| reference['context_source_name'] }.compact
      usage = names.to_h { |name| [name, []] }
      (site.collections['verses']&.docs || []).each do |doc|
        next unless published?(doc, site) && collections.key?(doc.data['collection_key']) && doc.data['layout'] == 'verse'

        cited = Array(doc.data['puranic_context']).flat_map { |context| Array(context['source_texts']) }.map { |source| source['text'] }.compact.uniq
        unknown = cited - names
        raise Jekyll::Errors::FatalException, "Register background sources: #{unknown.join(', ')}" unless unknown.empty?

        cited.each do |name|
          usage[name] << { 'url' => doc.url, 'en' => doc.data['title_en'] || doc.data['title'], 'hi' => doc.data['title_hi'] || doc.data['title_en'] || doc.data['title'] }
        end
      end
      site.data['reference_context_pages'] = usage

      guide = site.data.fetch('chalisa-learning', {})
      converter = site.find_converter_instance(Jekyll::Converters::Markdown)
      docs = site.collections['learning']&.docs || []
      site.data['reference_guide_chapters'] = Array(guide['chapters']).filter_map do |chapter|
        next unless chapter['status'] == 'published'

        doc = docs.find { |item| item.data['part'] == chapter['number'] && published?(item, site) }
        next unless doc

        fragment = Nokogiri::HTML.fragment(converter.convert(doc.content))
        seen = {}
        links = fragment.css('a[href]').filter_map do |anchor|
          href = anchor['href']
          next unless href.match?(%r{\Ahttps?://}i)

          begin
            # URI's parser needs escaped Unicode; retain the original href for rendering.
            uri = URI.parse(href.gsub(/[^\x00-\x7f]/) { |char| char.bytes.map { |byte| format('%%%02X', byte) }.join })
          rescue URI::InvalidURIError
            next
          end
          host = uri.host.to_s.downcase
          next if host.empty? || %w[hanumanji.ai www.hanumanji.ai creativecommons.org].include?(host)
          next if host == 'github.com' && uri.path.start_with?('/sanatan-learnings/')
          next if seen[href]

          seen[href] = true
          label = anchor.text.gsub(/\s+/, ' ').strip
          { 'url' => href, 'title' => label.empty? ? host : label, 'host' => host }
        end
        { 'title' => chapter['title'], 'url' => doc.url, 'links' => links }
      end
    end

    private

    def published?(doc, site)
      doc.data['published'] != false && doc.data['draft'] != true && doc.date <= site.time
    end
  end
end
