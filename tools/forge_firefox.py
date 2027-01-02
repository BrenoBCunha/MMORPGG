"""Leitura privada, somente das chaves current do World Forge no Firefox Windows."""
import json
import sqlite3
import struct
from pathlib import Path


def uncompress(data):
    pos = expected = shift = 0
    while True:
        value = data[pos]
        pos += 1
        expected |= (value & 127) << shift
        if value < 128:
            break
        shift += 7
    if expected > 256 << 20:
        raise ValueError('Bloco muito grande')
    out = bytearray()
    while pos < len(data):
        tag = data[pos]
        pos += 1
        kind = tag & 3
        count = (tag >> 2) + 1
        if not kind:
            if count > 60:
                width = count - 60
                count = 1 + int.from_bytes(data[pos:pos+width], 'little')
                pos += width
            out.extend(data[pos:pos+count])
            pos += count
        else:
            width = (0, 1, 2, 4)[kind]
            distance = int.from_bytes(data[pos:pos+width], 'little')
            pos += width
            if kind == 1:
                distance += (tag & 224) << 3
                count = 4 + ((tag >> 2) & 7)
            if not 0 < distance <= len(out):
                raise ValueError('Referência Snappy inválida')
            block = out[-distance:][:count]
            out.extend((block * (count // len(block) + 1))[:count])
        if len(out) > expected:
            raise ValueError('Comprimento inválido')
    if len(out) != expected:
        raise ValueError('Snappy truncado')
    return out


def chunks(data):
    if not data.startswith(b'\xff\x06\0\0sNaPpY'):
        raise ValueError('Formato Firefox desconhecido')
    pos = 10
    result = bytearray()
    while pos < len(data):
        kind = data[pos]
        size = int.from_bytes(data[pos+1:pos+4], 'little')
        if kind not in (0, 1) or size < 4 or pos+4+size > len(data):
            raise ValueError('Bloco Firefox inválido')
        body = data[pos+8:pos+4+size]
        result.extend(uncompress(body) if kind == 0 else body)
        pos += size+4
    return result


def structured(data):
    pos = 0
    objects = []

    def pair():
        nonlocal pos
        result = struct.unpack_from('<II', data, pos)
        pos += 8
        return result

    def read():
        nonlocal pos
        value, tag = pair()
        if tag == 0xffff0013:
            return None
        if tag in (0xffff0008, 0xffff0007):
            obj = {} if tag == 0xffff0008 else []
            objects.append(obj)
            while True:
                key = read()
                if key is None:
                    return obj
                item = read()
                if isinstance(obj, list):
                    if key != len(obj):
                        raise ValueError('Array esparso')
                    obj.append(item)
                else:
                    obj[key] = item
        if tag == 0xffff0004:
            size = value & 0x3fffffff
            enc = 'latin1' if value & 0x80000000 else 'utf-16-le'
            end = pos + (size if enc == 'latin1' else size*2)
            result = data[pos:end].decode(enc)
            pos = (end+7) & ~7
            return result
        if tag == 0xffff0003:
            return struct.unpack('<i',struct.pack('<I',value))[0]
        if tag == 0xffff0002:
            return bool(value)
        if tag == 0xffff0000:
            return None
        if tag == 0xffff000d:
            return objects[value]
        if tag < 0xfff00000:
            return struct.unpack_from('<d',data,pos-8)[0]
        raise ValueError(hex(tag))

    if pair()[1] != 0xfff10000:
        raise ValueError('Cabeçalho structured clone desconhecido')
    result = read()
    if pos != len(data):
        raise ValueError('Fim inválido')
    return result


def extract(file):
    db = sqlite3.connect(file.as_uri()+'?mode=ro',uri=True)
    try:
        name = db.execute('SELECT name FROM database').fetchone()[0]
        if name not in ('world-forge-models','world-forge-materials'):
            return
        rows = db.execute('SELECT data FROM object_data').fetchall()
        if not rows:
            return
        if len(rows)!=1:
            raise ValueError('Múltiplas chaves')
        raw = rows[0][0]
        if isinstance(raw,int):
            ref = db.execute('SELECT file_ids FROM object_data').fetchone()[0]
            path = file.with_suffix('.files') / str(int(ref.split()[0].strip('.')))
            data = chunks(path.read_bytes())
        else:
            data = uncompress(raw)
        return name,structured(data)
    finally:
        db.close()
