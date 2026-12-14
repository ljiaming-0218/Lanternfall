from pathlib import Path
import re, base64
root=Path(__file__).parent
registry=[]
for unit in ("i18n","orientation","cards","art","audio","map","enemies","expedition","expedition-view","battle","main"):
 s=(root/(unit+".js")).read_text()
 s=re.sub(r'^import\s+\{([\s\S]*?)\}\s+from\s+"\./([a-zA-Z0-9_-]+)\.js";',lambda m:"const {"+m[1]+"} = __units["+repr(m[2])+"];",s,flags=re.M)
 names=re.findall(r'^export (?:async\s+)?(?:function|const|let|class)\s+([a-zA-Z_$][\w$]*)',s,flags=re.M)
 s=re.sub(r'^export\s+','',s,flags=re.M)
 assert not re.search(r'^import\s',s,re.M),unit
 registry.append("__units["+repr(unit)+"]=(()=>{\n"+s+"\nreturn {"+','.join(names)+"};\n})();")
css='\n'.join((root/f).read_text() for f in ("style.css","expedition.css"))
css=re.sub(r'url\("(fonts/[^"]+\.woff2)"\)',lambda m:'url("data:font/woff2;base64,'+base64.b64encode((root/m[1]).read_bytes()).decode()+'")',css)
css=re.sub(r'url\("(assets/[^"]+\.webp)"\)',lambda m:'url("data:image/webp;base64,'+base64.b64encode((root/m[1]).read_bytes()).decode()+'")',css)
h=(root/'index.html').read_text()
h=re.sub(r'\s*<link rel="stylesheet" href="(?:style|expedition)\.css">','',h)
h=h.replace('</head>', '<style>\n'+css+'\n</style></head>')
js=('const __units={};\n'+'\n'.join(registry)).replace('</script','<\\/script')
h,n=re.subn(r'<script\s+type="module"\s+src="main\.js"\s*></script>',lambda _: '<script>\n'+js+'\n</script>',h)
assert n==1
(root/'Lanternfall-三舱远征.html').write_text(h)
