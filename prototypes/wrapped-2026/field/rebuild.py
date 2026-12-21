"""Bundle the local module preview into the offline study."""
from pathlib import Path
import base64
from concurrent.futures import ThreadPoolExecutor
import json
import subprocess as sp

out=Path(__file__).resolve().parent
src=out/'source'
modules=out.parents[2]/'node_modules'
licenses=(out/'credits.txt').read_text()
names='bark_willow_02 bark_willow_02_n dawn weathered_planks weathered_planks_n bark_bluegum bark_bluegum_n eucalyptus_bark eucalyptus_bark_n ground_grey ground_grey_n wood_chips wood_chips_n leafy_grass grass_path_3 shrub_02 shrub_02_a brick_wall_09 grey_plaster_02 clay_roof_tiles_02'.split()
def data(file,mime):
 return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode('ascii')
js=sp.check_output([modules/'.bin/esbuild',src/'main.js','--bundle','--minify','--target=es2022','--format=esm','--legal-comments=inline']).decode()
css=(src/'lettering.css').read_text()+(src/'style.css').read_text()
css=css.replace('url("fctc-logo.jpg")','url("'+data(src/'fctc-logo.jpg','image/jpeg')+'")')
for font in ['anton' ,'mono','archivo']:
 css=css.replace(font+'.woff2',data(src/(font+'.woff2'),'font/woff2'))
html=(src/'index.html').read_text().replace('<link rel="stylesheet" href="lettering.css"><link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
# Encode the delivery copy only. The reference JPEGs remain untouched.
def web_texture(name):
 file=src/'maps'/(name+'.jpg')
 cache=out/'encoded'
 cache.mkdir(exist_ok=True)
 target=cache/(name+'.webp')
 if not target.exists():
  quality='87' if name.endswith('_n') else '82'
  sp.run(['cwebp','-quiet','-sharp_yuv','-q',quality,str(file),'-o',str(target)],check=True)
 return name,data(target,'image/webp')
with ThreadPoolExecutor(5) as workers:
 maps=dict(workers.map(web_texture,names))
maps['fctcLogo']=data(src/'fctc-logo.jpg','image/jpeg')
html=html.replace('<script type="module" src="main.js"></script>', '<script type="module">window.localMaps='+json.dumps(maps)+';\n'+js.replace('</script',r'<\/script')+'</script>\n<!--\n'+licenses.replace('--','- -')+'-->')
(out/'index.html').write_text(html)
print('Local file',len(html),'bytes using',len(names),'maps')
