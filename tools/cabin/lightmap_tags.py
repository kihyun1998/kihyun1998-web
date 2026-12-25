DOMES = ('domeLeft', 'domeRight')
TAGS = ('day', 'night', 'ambient', *DOMES)
CURVES = {tag: 2 if tag == 'day' else 3 for tag in TAGS}
ENCODINGS = {2: 'srgb-twice', 3: 'srgb-thrice'}
