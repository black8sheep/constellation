import os
b=os.path.dirname(os.path.abspath(__file__))+os.sep
out=open(b+'head.html').read()+'\n# Filled in by the server (worker/index.js) from build/bank.txt, with only the nights this page may show.\n'+'</script>\n<script>\n'+open(b+'game.js').read()+'</script>\n</body>\n</html>\n'
open(os.path.join(b,'..','index.html'),'w').write(out)
