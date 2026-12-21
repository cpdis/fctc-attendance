import sys,tempfile,uuid,sqlite3
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'review-app'))
from field_notes import notes,clean

with tempfile.TemporaryDirectory() as d:
    path=Path(d)/'test.sqlite3'
    test=lambda row=None:notes(row,path)
    row=dict(id=str(uuid.uuid4()),version=0,text='New planting',x=1510,z=4,kind='Grass',archived=False,
             pose=dict(x=1530,z=18,s=5650,heading=-.18,yaw=.2,pitch=-.65))
    assert test()==(200,[])
    with ThreadPoolExecutor(2) as pool:
        assert sorted(x[0] for x in pool.map(test,[row,row]))==[200,409]
    latest=test()[1][0]
    assert latest['number']==latest['version']==1
    assert test(dict(latest,text='Correction'))[1][0]['version']==2
    assert test(dict(latest,text='Stale'))[0]==409
    deleted=test(dict(test()[1][0],archived=True))[1][0]
    assert deleted['version']==3 and deleted['archived']
    assert not test(dict(deleted,archived=False))[1][0]['archived']
    assert test(dict(row,id=str(uuid.uuid4())))[1][1]['number']==2
    for invalid in [dict(text=''),dict(kind='Bogus'),dict(version=-1),dict(x=float('nan')),dict(pose=dict(s=1)),dict(text=' '*1801)]:
        try:clean(dict(row,**invalid))
        except (KeyError,ValueError):continue
        raise AssertionError('invalid input accepted')
    print('PASS two concurrent writers, stale edits, update, archive, undo, numbering and 6 invalid inputs')
