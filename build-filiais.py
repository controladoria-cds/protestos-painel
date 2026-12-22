# python build-filiais.py "<xlsx>"  -> filiais.js (cadastro CNPJ -> código, nome, negócio, regional)
import zipfile,re,json,sys,collections
z=zipfile.ZipFile(sys.argv[1])
ss=[''.join(re.findall(r'<t[^>]*>(.*?)</t>',s,re.S)) for s in re.findall(r'<si>(.*?)</si>',z.read('xl/sharedStrings.xml').decode('utf8'),re.S)]
x=z.read('xl/worksheets/sheet1.xml').decode('utf8');rows=[]
for r in re.findall(r'<row [^>]*>(.*?)</row>',x,re.S):
    d={}
    for m in re.finditer(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)',r,re.S):
        v=re.search(r'<v>(.*?)</v>',m.group(3) or '');v=v.group(1) if v else ''
        d[m.group(1)]=ss[int(v)] if 't="s"' in m.group(2) and v else v
    rows.append(d)
rows=[r for r in rows[2:] if r.get('E')]
dig=lambda s:re.sub(r'\D','',s or '')
cnt=collections.Counter(dig(r['C']) for r in rows)
out={}
for r in rows:
    k=dig(r['C'])
    if cnt[k]>1: continue   # CNPJ 0000-00 repetido (totalizadores), não identifica filial
    out[k]={'emp':r.get('D',''),'cd':r['E'],'nome':r['F'].replace('&amp;','&').strip(),'grupo':r['G'],'regional':r['H']}
bad=[v['nome'] for v in out.values() if '�' in v['nome']]
print(len(out),'filiais;',len(bad),'nomes com caractere perdido',bad[:6])
open('filiais.js','w',encoding='utf8').write('window.FILIAIS='+json.dumps(out,ensure_ascii=False)+';')
