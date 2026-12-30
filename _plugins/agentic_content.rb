# Build-only, read-only exports from the same documents that render the website.
require 'json'
require 'digest'
require 'yaml'
require 'date'
require 'cgi'
require 'nokogiri'

module HanumanContent
  VERSION = '1.0'.freeze
  SECTIONS = %w[original-text transliteration word-meanings literal-translation interpretive-meaning story practical-application].freeze

  # Avoid interpreting exported Markdown/JSON as Liquid, Markdown or layouts.
  class Export < Jekyll::PageWithoutAFile
    def render_with_liquid?
      false
    end

    def extname
      '.txt' # Renderer must not turn exported .md into HTML.
    end

    def output_ext
      File.extname(name)
    end
  end

  class Generator < Jekyll::Generator
    safe true
    priority :low

    def generate(site)
      @site = site
      @origin = site.config.fetch('url').sub(%r{/$}, '') + site.config.fetch('baseurl', '').sub(%r{/$}, '')
      @records = []
      @export_paths = {}
      @published = {}
      @catalog = []
      @collections = site.data.fetch('collections', {}).select { |_, c| c['enabled'] == true }
      docs = site.collections.fetch('verses').docs.select do |doc|
        @collections.key?(doc.data['collection_key']) && doc.data['layout'] == 'verse' && doc.data['published'] != false && doc.data['draft'] != true && doc.date <= @site.time
      end
      docs.each { |doc| @published[url(doc.url).sub(%r{/$}, '')] = doc }
      # Rebuild the template metadata table so disabled collections cannot leave stale entries.
      site.data['canonical_source_metadata'] = {}
      @collections.each do |key, config|
        selected = docs.select { |doc| doc.data['collection_key'] == key }
        canonical, metadata = canonical_data(key)
        # Let collection pages render preserved supporting text without duplicating source data.
        site.data['canonical_source_metadata'][key] = canonical.fetch('_meta', {})
        sequence = canonical.fetch('_meta', {}).fetch('sequence', [])
        selected.sort_by! { |doc| [sequence.index(doc.basename_without_ext) || sequence.size, doc.data['verse_number'].to_i, doc.basename_without_ext] }
        entries = selected.map do |doc|
          index = sequence.index(doc.basename_without_ext)
          position = index ? index + 1 : (doc.data['verse_number'].is_a?(Integer) ? doc.data['verse_number'] : nil)
          verse(doc, key, config, metadata, position, canonical[doc.basename_without_ext] || {}, canonical.fetch('_meta', {}))
        end
        @catalog << {
          'id' => key, 'titles' => { 'en' => config['name_en'], 'hi' => config['name_hi'] },
          'canonical_url' => url(config['permalink_base']),
          'published_entries' => entries.size,
          'canonical_entries' => sequence.empty? ? nil : sequence.size,
          'coverage_complete' => sequence.empty? ? nil : (sequence.sort == selected.map(&:basename_without_ext).sort),
          'inventory_url' => url("/content/v1/collections/#{key}.json")
        }
        emit("/content/v1/collections/#{key}.json", {
          'schema_version' => VERSION, 'type' => 'collection', **@catalog.last,
          'entries' => entries,
          'canonical_inventory' => sequence.each_with_index.map do |id, i|
            match = entries.find { |entry| entry['id'] == "#{key}/#{id}" }
            { 'id' => "#{key}/#{id}", 'position' => i + 1, 'published' => !match.nil?,
              'canonical_url' => match && match['canonical_url'] }
          end
        })
      end
      learning_redirects
      chapters = decoded
      manifest = { 'schema_version' => VERSION, 'type' => 'catalog', 'site_url' => @origin,
                   'documentation_url' => url('/content/'), 'schema_url' => url('/content/v1/entry.schema.json'),
                   'collections' => @catalog, 'decoded' => chapters }
      emit('/content/v1/index.json', manifest)
      discovery(manifest)
      @site.data['agentic_content'] = manifest
    end

    private

    def url(path)
      return nil if path.nil? || path.empty?
      return path if path.match?(%r{\Ahttps?://})
      @origin + '/' + path.sub(%r{\A/}, '')
    end

    def canonical_link(path)
      link = url(path)
      doc = link && @published[link.sub(%r{/$}, '')]
      doc ? url(doc.url) : link
    end

    def canonical_data(key)
      path = %w[yml yaml].map { |ext| File.join(@site.source, 'data', 'verses', "#{key}.#{ext}") }.find { |p| File.file?(p) }
      return [{}, nil] unless path
      [YAML.safe_load(File.read(path), permitted_classes: [Date, Time], aliases: true) || {}, path.delete_prefix(@site.source + '/')]
    end

    def localized(value, lang)
      if value.is_a?(Hash)
        return localized(value[lang], lang) if value.key?('en') || value.key?('hi')
        value.transform_values { |item| localized(item, lang) }
      elsif value.is_a?(Array)
        value.map { |item| localized(item, lang) }
      else
        value.is_a?(String) && value.strip.empty? ? nil : value
      end
    end

    def present?(value)
      case value
      when Hash then value.values.any? { |v| present?(v) }
      when Array then value.any? { |v| present?(v) }
      else !value.nil? && !value.to_s.strip.empty?
      end
    end

    def revision(doc)
      path = File.join(@site.source, doc.relative_path.sub(%r{\A/}, ''))
      Digest::SHA256.file(path).hexdigest
    end

    def provenance(doc)
      { 'repository_url' => 'https://github.com/sanatan-learnings/hanuman-gpt',
        'file' => doc.relative_path.sub(%r{\A/}, ''), 'content_sha256' => revision(doc),
        'review_status' => doc.data['review_status'] || 'not_recorded',
        'generation' => (doc.data['generation'] || {}).select { |k, _| %w[provider model evaluation source_commit].include?(k) },
        'repository_license' => 'Apache-2.0', 'source_text_license' => nil }
    end

    def media(path)
      return nil unless path.is_a?(String) && path.start_with?('/')
      full = File.expand_path(path.delete_prefix('/'), @site.source)
      return nil unless full.start_with?(@site.source + '/') && File.file?(full) && File.size?(full)
      url(path)
    end

    def verse(doc, key, config, canonical_file, position, canonical_entry, canonical_metadata)
      d = doc.data
      id = "#{key}/#{doc.basename_without_ext}"
      source = { 'text' => d['devanagari'], 'script' => 'Devanagari',
                 'language' => d['source_language'] || config['source_language'],
                 'canonical_file' => canonical_file,
                 'printed_reference' => d['source_number'] || canonical_entry['source_number'],
                 'source_lines' => d['source_lines'] || canonical_entry['source_lines'],
                 'source_section' => d['source_section'] || canonical_entry['source_section'],
                 'reference' => canonical_metadata['source'],
                 'definitive_file' => canonical_metadata['source_file'] }
      content_fields = %w[literal_translation interpretive_meaning story practical_application puranic_context]
      languages = %w[en hi].select do |lang|
        (content_fields - ['puranic_context']).any? do |field|
          present?(localized(d[field].is_a?(String) ? { 'en' => d[field] } : d[field], lang))
        end || Array(d['word_meanings']).any? do |item|
          present?(item['meaning'].is_a?(Hash) ? item['meaning'][lang] : (lang == 'en' ? item['meaning'] : nil))
        end
      end
      exports = {}
      languages.each do |lang|
        base = "/content/v1/#{lang}/verses/#{id}"
        exports[lang] = { 'json' => url(base + '.json'), 'markdown' => url(base + '.md') }
        content = content_fields.to_h do |field|
          value = d[field].is_a?(String) ? { 'en' => d[field] } : d[field]
          [field, localized(value, lang)]
        end
        content['word_meanings'] = d['word_meanings']&.map do |item|
          meaning = item['meaning'].is_a?(String) ? { 'en' => item['meaning'] } : item['meaning']
          item.merge('meaning' => localized(meaning, lang))
        end
        # Existing phonetic notes have English instructions and are not a Hindi translation.
        content['pronunciation_notes'] = lang == 'en' ? d['phonetic_notes'] : nil
        name_entry = d['verse_type'] == 'name'
        sections = name_entry ? SECTIONS - %w[word-meanings story practical-application] : SECTIONS
        record = { 'schema_version' => VERSION, 'type' => 'verse', 'id' => id, 'language' => lang,
                   'title' => d["title_#{lang}"] || (lang == 'en' ? d['title'] : nil),
                   'canonical_url' => url(doc.url), 'reading_url' => url(doc.url) + "?lang=#{lang}",
                   'collection' => key, 'verse_type' => d['verse_type'], 'position' => position,
                   'source' => source,
                   'transliteration' => { 'text' => d['transliteration'], 'scheme' => d['transliteration_scheme'] || config['transliteration_scheme'] },
                   'content' => content, 'provenance' => provenance(doc).merge(
                     'source_text_license' => canonical_metadata['source_text_license']),
                   'navigation' => { 'previous' => canonical_link(d['previous_verse']), 'next' => canonical_link(d['next_verse']) },
                   'sections' => (sections + (present?(d['puranic_context']) ? ['sources'] : [])).to_h do |section|
                     section_language = section == 'transliteration' && !name_entry ? 'en' : lang
                     [section, url(doc.url) + "?lang=#{section_language}##{section}"]
                   end,
                   'media' => { 'image' => media(d['image']),
                                'audio_full' => d['audio_available'] == false ? nil : media("/audio/#{id}-full.mp3"),
                                'audio_slow' => d['audio_available'] == false ? nil : media("/audio/#{id}-slow.mp3") },
                   'exports' => exports[lang] }
        emit(base + '.json', record)
        emit(base + '.md', verse_markdown(record))
        @records << record
      end
      doc.data['agentic_exports'] = exports
      { 'id' => id, 'canonical_url' => url(doc.url), 'languages' => exports }
    end

    def readable(value)
      case value
      when nil then 'Not provided.'
      when Hash then value.map { |k, v| "- **#{k.tr('_', ' ')}**: #{readable(v)}" }.join("\n")
      when Array then value.map { |v| readable(v) }.join("\n\n")
      else value.to_s
      end
    end

    def verse_markdown(record)
      sections = { 'Original text' => record.dig('source', 'text'),
                   'Transliteration' => record.dig('transliteration', 'text'),
                   'Word meanings' => record.dig('content', 'word_meanings'),
                   'Literal translation' => record.dig('content', 'literal_translation'),
                   'Interpretive meaning' => record.dig('content', 'interpretive_meaning'),
                   'Story and context' => record.dig('content', 'story'),
                   'Contemporary practical application' => record.dig('content', 'practical_application'),
                   'Additional source context' => record.dig('content', 'puranic_context') }
      anchors = %w[original-text transliteration word-meanings literal-translation interpretive-meaning story practical-application sources]
      "# #{record['title'] || record['id']}\n\nID: #{record['id']}\nLanguage: #{record['language']}\nSource language: #{record.dig('source', 'language') || 'not recorded'}\nTransliteration scheme: #{record.dig('transliteration', 'scheme') || 'not recorded'}\nCanonical page: #{record['canonical_url']}\n\n" +
        sections.each_with_index.map do |(name, value), index|
          citation = record['sections'][anchors[index]]
          "## #{name}\n\n" + (citation ? "Citation: #{citation}\n\n" : '') + "#{readable(value)}\n"
        end.join("\n") +
        "\n## Provenance\n\n#{readable(record['provenance'])}\n\nReview status is metadata, not certification of meaning or pronunciation.\n"
    end

    def decoded
      guide = @site.data.fetch('chalisa-learning')
      published = guide.fetch('chapters').select { |chapter| chapter['status'] == 'published' }
      reading = published.reject { |chapter| chapter['track'] == 'background' }
      entries = published.map do |chapter|
        index = reading.index(chapter)
        previous_chapter = index && index.positive? ? reading[index - 1] : nil
        next_chapter = index ? reading[index + 1] : nil
        doc = @site.collections.fetch('learning').docs.find { |d| d.data['part'] == chapter['number'] && d.data['published'] != false && d.data['draft'] != true && d.date <= @site.time }
        raise "Published Decoded chapter missing: #{chapter['slug']}" unless doc
        base = "/content/v1/en/decoded/#{chapter['slug']}"
        body = doc.content.sub(/<!-- Generated from.*?-->\s*/m, '')
        html = Nokogiri::HTML.fragment(@site.find_converter_instance(Jekyll::Converters::Markdown).convert(body))
        canonical = url(doc.url)
        links = html.css('a[href]').map { |a| a['href'] }
        references = links.select { |href| href.match?(%r{\Ahttps?://}) }.uniq
        related = links.map { |href| url(href.split(/[?#]/).first).to_s.sub(%r{/$}, '') }.select { |href| @published.key?(href) }.map { |href| url(@published[href].url) }.uniq
        exports = { 'json' => url(base + '.json'), 'markdown' => url(base + '.md') }
        prov = provenance(doc).merge('source_repository' => guide['repository'], 'source_revision' => guide['revision'],
                                    'source_file' => doc.data['source_file'], 'attribution' => guide['credit'],
                                    'content_license' => guide['license'], 'license_url' => guide['license_url'])
        record = { 'schema_version' => VERSION, 'type' => 'chapter', 'id' => "decoded/#{chapter['slug']}",
                   'language' => 'en', 'title' => doc.data['title'], 'canonical_url' => canonical,
                   'reading_url' => canonical + '?lang=en', 'collection' => 'decoded',
                   'position' => chapter.fetch('display_number', chapter['number']), 'learning_question' => chapter['question'],
                   'content' => { 'markdown' => body }, 'references' => references,
                   'related_verses' => related,
                   'sections' => html.css('h2[id], h3[id]').to_h { |h| [h['id'], canonical + '#' + h['id']] },
                   'navigation' => { 'previous' => chapter_link(previous_chapter),
                                     'next' => chapter_link(next_chapter) },
                   'provenance' => prov, 'exports' => exports }
        emit(base + '.json', record)
        emit(base + '.md', "# #{record['title']}\n\nCanonical page: #{canonical}\nLanguage: en\n\n#{body}\n\n## Export provenance\n\n#{readable(prov)}\n")
        doc.data['agentic_exports'] = { 'en' => exports }
        @records << record
        { 'id' => record['id'], 'canonical_url' => canonical, 'languages' => { 'en' => exports } }
      end
      { 'title' => guide['title'], 'published_chapters' => entries.size, 'languages' => ['en'],
        'unavailable_languages' => ['hi'], 'entries' => entries,
        'planned_chapters' => guide['chapters'].reject { |c| c['status'] == 'published' }.map { |c| { 'id' => "decoded/#{c['slug']}", 'status' => c['status'] } } }
    end

    # Cloudflare gets real HTTP redirects; raw fallback pages also work locally.
    # Query strings are preserved by Pages; browser fragments remain on navigation.
    def learning_redirects
      guide = @site.data.fetch('chalisa-learning')
      return unless guide['chapters'].any? { |chapter| chapter['route'] }
      redirects = { '/chalisa/learn/' => '/learn/hanuman-chalisa/' }
      guide['chapters'].each do |chapter|
        legacy = '/chalisa/learn/' + chapter['slug'] + '/'
        target = chapter['route'] || legacy
        redirects[legacy] = target unless legacy == target
      end
      prefix = @site.config.fetch('baseurl', '').sub(%r{/$}, '')
      rules = []
      redirects.each do |legacy, target|
        destination = prefix + target
        escaped = CGI.escapeHTML(destination)
        html = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex\"><link rel=\"canonical\" href=\"#{CGI.escapeHTML(url(target))}\"><title>Page moved</title></head><body><p>This page has moved. <a href=\"#{escaped}\">Continue to Learn</a>.</p><script>window.location.replace(#{JSON.generate(destination)} + window.location.search + window.location.hash);</script></body></html>\n"
        emit(legacy + 'index.html', html)
        rules << "#{prefix}#{legacy} #{destination} 301"
        rules << "#{prefix}#{legacy.delete_suffix('/')} #{destination} 301"
      end
      emit('/_redirects', rules.join("\n") + "\n")
    end

    def chapter_link(chapter)
      chapter ? url(chapter['route'] || '/chalisa/learn/' + chapter['slug'] + '/') : nil
    end

    def discovery(manifest)
      pages = [url('/'), url('/content/')] + @site.pages.select { |page| page.data['learning_hub'] }.map { |page| url(page.url) } + @catalog.map { |c| c['canonical_url'] } + @records.map { |r| r['canonical_url'] }
      xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" +
            pages.uniq.sort.map { |page| "  <url><loc>#{CGI.escapeHTML(page)}</loc></url>" }.join("\n") + "\n</urlset>\n"
      emit('/sitemap.xml', xml)
      # Preserve the existing default access behavior; no training-specific rules.
      robots = @site.config['agentic_preview'] ? "User-agent: *\nDisallow: /\n" : "Sitemap: #{url('/sitemap.xml')}\n"
      emit('/robots.txt', robots)
      headers = "/content/v1/*.json\n  Content-Type: application/json; charset=utf-8\n  X-Content-Type-Options: nosniff\n/content/v1/*.md\n  Content-Type: text/markdown; charset=utf-8\n  X-Content-Type-Options: nosniff\n/llms.txt\n  Content-Type: text/plain; charset=utf-8\n"
      headers += "/*\n  X-Robots-Tag: noindex\n" if @site.config['agentic_preview']
      emit('/_headers', headers)
      emit('/llms.txt', "# Hanumanji.ai\n\n> Sacred verse study and Hanuman Guide. Original text, translations, interpretation and contemporary reflection are distinct content types.\n\n## Content access\n\n- [Learn: foundations and text paths](#{url('/learn/')})\n- [Documentation](#{url('/content/')})\n- [Versioned catalog](#{url('/content/v1/index.json')})\n- [Entry schema](#{url('/content/v1/entry.schema.json')})\n- [Sitemap](#{url('/sitemap.xml')})\n\n## Collections\n\n" + @catalog.map { |c| "- [#{c.dig('titles', 'en')}](#{c['inventory_url']}): #{c['published_entries']} published explanations; #{c['canonical_entries'] || 'unknown'} canonical entries." }.join("\n") + "\n\n## Learning guide\n\n#{manifest.dig('decoded', 'published_chapters')} published chapters; English only. Planned chapters are not exported as complete content. Read the chapter's learning question and references; follow related verse links.\n\n## Citation and interpretation\n\nCite the canonical page and section URL supplied in each record, with collection and verse/chapter ID. A sequence position is not a printed verse reference. Missing fields mean unknown/not provided. Review status is not scholarly certification. Follow source attribution and license metadata; a repository license does not establish the license of every underlying text. Pronunciation notes are separate from transliteration. This file is discovery documentation, not an access-control or training-policy declaration.\n")
    end

    def emit(path, value)
      raise "Duplicate export path: #{path}" if @export_paths[path]
      @export_paths[path] = true
      page = Export.new(@site, @site.source, File.dirname(path).sub(%r{\A/}, ''), File.basename(path))
      page.data = { 'layout' => nil, 'sitemap' => false }
      page.content = value.is_a?(Hash) ? JSON.pretty_generate(value) + "\n" : value
      @site.pages << page
    end
  end
end
