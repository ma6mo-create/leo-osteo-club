from pathlib import Path
import subprocess,concurrent.futures as cf,json,hashlib
base=Path('surfaces')
base.mkdir(exist_ok=True)
def get(u,out,md5=None):
 if not out.exists():subprocess.run(['curl','-A','Leo-Osteo-Club/1.0 (3D materials)','-fsSL','--max-time','40','--retry','1',u,'-o',str(out)],check=True)
 if md5: assert hashlib.md5(out.read_bytes()).hexdigest()==md5
def process(t):
 try:
  out=base/(t+'.json');get('https://api.polyhaven.com/files/'+t,out)
  d=json.loads(out.read_text())
  for s in ['Diffuse','nor_gl','arm'] if 'arm' in d else ['Diffuse','nor_gl','AO','Rough']:
   j=d[s]['2k']['jpg'];get(j['url'],base/(t+'_'+s+'.jpg'),j['md5']);print(t,s,j['size'],flush=True)
 except Exception as e:raise RuntimeError(t) from e
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(process,['white_stucco_02','oak_veneer_01','cotton_jersey','leather_white','denim_fabric_04']))
