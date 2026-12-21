"""Private preview only. The caller checks both the device and the tailnet identity."""
import json, math, sqlite3, re
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

DB=Path(__file__).resolve().parent/'field-notes.sqlite3'
TYPES=('Vegetation','Grass','Path surface','Houses','Road','Water','Other')

def valid(value,start,end):
    return type(value) in (float,int) and start<=value<=end and math.isfinite(value)

def clean(data):
    if not isinstance(data,dict) or not isinstance(data.get('pose'),dict):
        raise ValueError
    p=data['pose']
    if not (isinstance(data['id'],str) and re.fullmatch('[a-f0-9-]{36}',data['id']) and
            type(data['version']) is int and 0<=data['version']<10000000 and
            data['kind'] in TYPES and type(data['archived']) is bool and
            isinstance(data['text'],str) and 0<len(data['text'].strip())<=1800 and
            valid(data['x'],-4000,6500) and valid(data['z'],-5500,5500) and
            valid(p['x'],-300,2250) and valid(p['z'],-1550,1550) and
            valid(p['s'],0,7991.675) and valid(p['heading'],-3.15,3.15) and
            valid(p['yaw'],-10000,10000) and valid(p['pitch'],-1.11,1.06)):
        raise ValueError
    row={k:data[k] for k in ['x','z','id','version','text','kind','archived']}
    row['pose']={k:p[k] for k in ['s','x','z','heading','yaw','pitch']}
    row['updated']=datetime.now(timezone.utc).isoformat()
    return row

def notes(change=None,path=None):
    # Serialize the version check and insertion. A stale phone must never
    # silently replace an edit made on the Mac. A removal keeps its history.
    with closing(sqlite3.connect(path or DB,timeout=4)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS revisions (id TEXT, version INTEGER, number INTEGER, body TEXT NOT NULL, PRIMARY KEY(id,version))')
        if change is not None:
            row=clean(change)
            db.execute('BEGIN IMMEDIATE')
            current=db.execute('SELECT version,number FROM revisions WHERE id=? ORDER BY version DESC LIMIT 1',(row['id'],)).fetchone()
            if (current[0] if current else 0)!=row['version']:
                return 409,[]
            row['number']=current[1] if current else db.execute('SELECT coalesce(max(number),0)+1 FROM revisions').fetchone()[0]
            row['version']+=1
            db.execute('INSERT INTO revisions VALUES (?,?,?,?)',(row['id'],row['version'],row['number'],json.dumps(row)))
        return 200,[json.loads(d[0]) for d in db.execute('SELECT body FROM revisions JOIN (SELECT id,max(version) version FROM revisions GROUP BY id) USING(id,version) ORDER BY number')]

def handle(handler):
    value=None
    if handler.command=='POST':
        if (handler.headers.get('Origin')!='https://preview.invalid'
            or handler.headers.get('X-Field-Notes')!='1'
            or handler.headers.get_content_type()!='application/json'):
            return handler.send_error(403)
        try:
            size=int(handler.headers.get('Content-Length','0'))
            if not 0<size<=24000 or handler.headers.get('Transfer-Encoding'):
                return handler.send_error(413)
            value=json.loads(handler.rfile.read(size))
            if not isinstance(value,dict):
                raise ValueError
        except (ValueError,RecursionError):
            return handler.send_error(400)
    try:
        status,rows=notes(value)
    except (KeyError,ValueError,TypeError,OverflowError):
        return handler.send_error(400)
    except sqlite3.Error:
        return handler.send_error(503)
    data=json.dumps(rows).encode()
    handler.send_response(status)
    handler.send_header('Cache-Control','private, no-store')
    handler.send_header('Content-Type','application/json')
    handler.send_header('X-Content-Type-Options','nosniff')
    handler.send_header('Content-Length',str(len(data)))
    handler.end_headers()
    if handler.command!='HEAD':
        handler.wfile.write(data)
