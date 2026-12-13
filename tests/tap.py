"""Print the centre of the first on-screen UI node whose text or content-desc contains the given words."""
import re, sys, xml.etree.ElementTree as ET
want = sys.argv[2].lower()
for node in ET.parse(sys.argv[1]).iter('node'):
    label = (node.get('text', '') + ' ' + node.get('content-desc', '')).lower()
    m = re.match(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
    if want in label and m:
        x1, y1, x2, y2 = map(int, m.groups())
        if x2 > x1 and y2 > y1:
            print((x1 + x2) // 2, (y1 + y2) // 2)
            break
