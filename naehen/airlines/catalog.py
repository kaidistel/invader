"""Generate the shared airport catalog and import it into the game.
Source: OurAirports public-domain data; airline economics are simulated.
"""
import csv,json,os,sys,urllib.request,urllib.error,math
from pathlib import Path
from collections import defaultdict
BASE=Path(__file__).parent
def get(path,filename):
    if path:
        return Path(path).read_text(encoding='utf-8-sig')
    url='https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/'+filename
    with urllib.request.urlopen(url,timeout=45) as f:return f.read().decode('utf-8-sig')
def build():
    airports=csv.DictReader(get(os.environ.get('AIRPORT_CSV'),'airports.csv').splitlines())
    runways=defaultdict(lambda:[0,0])
    for r in csv.DictReader(get(os.environ.get('RUNWAY_CSV'),'runways.csv').splitlines()):
        if r['closed']=='1':continue
        try:l=round(float(r['length_ft'])*.3048)
        except (ValueError,TypeError):continue
        surface=r['surface'].upper()
        if 'WATER' in surface or not l:continue
        hard=surface.startswith(('ASP','CON','BIT','PEM','PAV','TARM')) or surface in {'C','A','B'}
        # Unknown surface not treated as paved; only explicitly identified soft surfaces work.
        soft=any(s in surface for s in ('GRASS','GRS','TURF','GRAVEL','GVL','GRVL','EARTH','DIRT','SAND','CLAY','SOD','GRE')) or surface in {'G','S','D'}
        if hard or soft:
            i=0 if hard else 1;runways[r['airport_ident']][i]=max(runways[r['airport_ident']][i],l)
    out=[]
    for a in airports:
        kind={'small_airport':1,'medium_airport':2,'large_airport':3}.get(a['type'])
        if not kind:continue
        ident=a['ident']; hard,soft=runways[ident];name=a['name'];ul='ultralight' in name.lower() or 'ultraleicht' in name.lower()
        # DULV and operator: Erkelenz-Kückhoven is UL-only, 450 m grass.
        if ident=='DE-0196':name='Erkelenz-Kückhoven';hard,soft,ul=0,450,True
        if ident=='EDWN':name='Nordhorn-Lingen (Klausheide)'
        if ident=='EDWL':name='Langeoog'
        out.append([ident,a['iata_code'],name,a['municipality'],a['iso_country'],round(float(a['latitude_deg']),5),round(float(a['longitude_deg']),5),kind,hard,soft,ul,a['scheduled_service']=='yes'])
    assert len(out)>30000 and all(any(a[0]==x for a in out) for x in ('EDWN','EDWL','DE-0196','EDDG','EDLW','EGLL'))
    return out
def main():
    if '--import' in sys.argv:
        url=os.environ['NAEHEN_SUPABASE_URL'].rstrip('/')
        if url!='https://hcnpgqfkeqxuihhxvnwl.supabase.co':raise ValueError('Unexpected project')
        key=os.environ['NAEHEN_SUPABASE_SECRET_KEY']
        def send(rows):
            body=json.dumps({'p_rows':rows},ensure_ascii=False).encode()
            headers={'apikey':key,'Content-Type':'application/json'}
            if key.startswith('eyJ'):headers['Authorization']='Bearer '+key
            req=urllib.request.Request(url+'/rest/v1/rpc/naa_import_airports',data=body,headers=headers)
            with urllib.request.urlopen(req,timeout=35) as f:return json.load(f)
        count=send([])
        if count>=48000 and '--force' not in sys.argv:
            print(f'Airport catalog already populated: {count} airports')
            return
    rows=build()
    print(f'{len(rows)} airports, {sum(max(x[8:10])>0 for x in rows)} with known runway; {sum(x[7]==1 for x in rows)} small airfields')
    if '--export' in sys.argv:
        Path('/tmp/naa-airports.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
    if '--import' in sys.argv:
        for i in range(0,len(rows),2000):
            if send(rows[i:i+2000])!=len(rows[i:i+2000]):raise ValueError('Catalog batch incomplete')
        print(f'Airport catalog imported: {send([])} airports.')
if __name__=='__main__':main()
