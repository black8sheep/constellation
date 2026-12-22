import os
b=os.path.dirname(os.path.abspath(__file__))+os.sep
out=open(b+'head.html').read()+'\n# Filled in by the server (worker/index.js) from build/bank.txt, with only the nights this page may show.\n'+'</script>\n<script>\n'+open(b+'game.js').read()+'</script>\n</body>\n</html>\n'
open(os.path.join(b,'..','index.html'),'w').write(out)

# the figures' stars and lines, for the server's link pictures (worker/card.js)
import json
g=open(b+'game.js').read();d,_=json.JSONDecoder().raw_decode(g[g.index('const SKYLIB=')+13:])
open(os.path.join(b,'..','worker','skies.js'),'w').write('// Written by build/assemble.py from SKYLIB in build/game.js. Do not edit.\nexport default '+json.dumps({k:[{x:s[x] for x in 'npe'} for s in v] for k,v in d.items()},separators=(',',':'))+';\n')
