"""One isolated process per import. Input bytes and output fragments only."""
import sys,io,json,re,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'.parser'))
MIB=1024**2
def extract(data,ext):
    if not 0<len(data)<=10*MIB:raise ValueError()
    items=[]
    size=0
    def add(ref,text):
        nonlocal size
        text=' '.join(text.split())
        if not text:return
        size+=len(text)
        if len(items)>=2000 or size>1000000:raise ValueError()
        items.append({'ref':ref,'text':text})
    if ext=='txt':
        for n,s in enumerate(data.decode('utf-8-sig').splitlines(),1):add(f'Строка {n}',s)
    elif ext=='pdf':
        import pypdfium2 as pdf
        with pdf.PdfDocument(data) as doc:
            if len(doc)>2000:raise ValueError()
            for n in range(len(doc)):
                page=doc[n]
                textpage=page.get_textpage()
                for j,part in enumerate(re.split(r'\n\s*\n',textpage.get_text_bounded()),1):
                    add(f'Страница {n+1}, блок {j}',part)
                textpage.close()
                page.close()
    elif ext in ('docx','pptx'):
        from defusedxml.ElementTree import fromstring
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if len(z.filelist)>2000 or sum(f.file_size for f in z.filelist)>50*MIB:raise ValueError()
            def paragraphs(root):
                for block in root.iter():
                    if block.tag.endswith('}p'):
                        yield ''.join(t.text or '' for t in block.iter() if t.tag.endswith('}t'))
            if ext=='docx':
                root=fromstring(z.read('word/document.xml'))
                for n,s in enumerate(paragraphs(root),1):add(f'Абзац {n}',s)
            else:
                ids=sorted(int(m[1]) for name in z.namelist() if (m:=re.fullmatch(r'ppt/slides/slide(\d+)\.xml',name)))
                for n in ids:
                    root=fromstring(z.read(f'ppt/slides/slide{n}.xml'))
                    shapes=(s for s in root.iter() if s.tag.endswith(('}sp','}graphicFrame')))
                    for j,shape in enumerate(shapes,1):add(f'Слайд {n}, объект {j}',' '.join(paragraphs(shape)))
    else:raise ValueError()
    return items

if __name__=='__main__':
    try:print(json.dumps(extract(sys.stdin.buffer.read(10*MIB+1),sys.argv[1]),ensure_ascii=False))
    except Exception:sys.exit(1)
