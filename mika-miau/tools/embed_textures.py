#!/usr/bin/env python3
"""Embed external image files referenced by a .glb into its binary chunk.

Kenney's GLB files reference "Textures/colormap.png" as an external file.
This script writes a self-contained copy so the game only has to load one
file per model.

Usage: python3 embed_textures.py <input.glb> <output.glb>
"""
import json
import os
import struct
import sys


def read_glb(path):
    data = open(path, 'rb').read()
    magic, version, length = struct.unpack('<4sII', data[:12])
    if magic != b'glTF':
        raise ValueError(f'{path}: not a GLB file')
    offset = 12
    js, binchunk = None, b''
    while offset < length:
        clen, ctype = struct.unpack('<I4s', data[offset:offset + 8])
        chunk = data[offset + 8:offset + 8 + clen]
        if ctype == b'JSON':
            js = json.loads(chunk.decode('utf-8'))
        elif ctype == b'BIN\x00':
            binchunk = chunk
        offset += 8 + clen
    return js, bytearray(binchunk)


def pad4(b, fill):
    while len(b) % 4:
        b += fill
    return b


def write_glb(path, js, binchunk):
    jbytes = pad4(bytearray(json.dumps(js, separators=(',', ':')).encode('utf-8')), b' ')
    binchunk = pad4(bytearray(binchunk), b'\x00')
    total = 12 + 8 + len(jbytes) + (8 + len(binchunk) if binchunk else 0)
    out = bytearray(struct.pack('<4sII', b'glTF', 2, total))
    out += struct.pack('<I4s', len(jbytes), b'JSON') + jbytes
    if binchunk:
        out += struct.pack('<I4s', len(binchunk), b'BIN\x00') + binchunk
    open(path, 'wb').write(out)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    js, binchunk = read_glb(src)
    base = os.path.dirname(os.path.abspath(src))
    images = js.get('images', [])
    if not js.get('buffers'):
        js['buffers'] = [{'byteLength': 0}]
    js.setdefault('bufferViews', [])
    for img in images:
        uri = img.get('uri')
        if not uri or uri.startswith('data:'):
            continue
        blob = open(os.path.join(base, uri), 'rb').read()
        binchunk = pad4(binchunk, b'\x00')
        view = {'buffer': 0, 'byteOffset': len(binchunk), 'byteLength': len(blob)}
        binchunk += blob
        js['bufferViews'].append(view)
        img['bufferView'] = len(js['bufferViews']) - 1
        img['mimeType'] = 'image/png' if uri.lower().endswith('.png') else 'image/jpeg'
        del img['uri']
    binchunk = pad4(binchunk, b'\x00')
    js['buffers'][0]['byteLength'] = len(binchunk)
    js['buffers'][0].pop('uri', None)
    write_glb(dst, js, binchunk)


if __name__ == '__main__':
    main()
