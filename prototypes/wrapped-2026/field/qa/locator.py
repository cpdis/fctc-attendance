from pathlib import Path
import json
qa=Path(__file__).parent
a=json.loads((qa/'atlas-data.json').read_text())
mini={'lakes':[[[round(x),round(z)] for x,z in line] for _,line in a['waters']],
      'roads':[[[round(x),round(z)] for x,z in line] for w,line,_ in a['roads'] if w>6.2]}
(qa.parent/'source/locator.js').write_text('// Simplified Overture water and main roads. See credits.txt.\nexport const atlas='+json.dumps(mini,separators=(',',':'))+'\n')
