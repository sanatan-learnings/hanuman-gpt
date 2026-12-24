"""Read definitive texts without treating explicitly marked metadata as verses."""

METADATA_START = '--- BEGIN SOURCE METADATA ---'
METADATA_END = '--- END SOURCE METADATA ---'


def source_lines(text):
    """Return (original line number, text) pairs outside metadata blocks.

    One optional metadata block is allowed before the source body. Unmarked
    lines are never discarded. Original line numbers survive for provenance.
    """
    result = []
    in_metadata = False
    seen_metadata = False
    body_started = False
    for number, line in enumerate(text.splitlines(), 1):
        marker = line.strip()
        if marker == METADATA_START:
            if in_metadata or seen_metadata or body_started:
                raise ValueError(f'Source line {number}: metadata must be one leading block')
            in_metadata = seen_metadata = True
        elif marker == METADATA_END:
            if not in_metadata:
                raise ValueError(f'Source line {number}: metadata end without start')
            in_metadata = False
        elif not in_metadata:
            result.append((number, line))
            body_started = body_started or bool(marker)
    if in_metadata:
        raise ValueError('Source line EOF: unterminated metadata block')
    return result
