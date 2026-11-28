"""Resume extraction and explainable job matching API."""
import io, json, os, re
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
import fitz
from docx import Document
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app=FastAPI(title='PlacePro Resume NLP',version='1.1.0')
if os.getenv('APP_ENV')=='production' and not os.getenv('NLP_API_KEY'):
 raise RuntimeError('NLP_API_KEY is required when APP_ENV=production')
TAXONOMY={
 'Programming Languages':{'python':['python'],'javascript':['javascript','js'],'typescript':['typescript','ts'],'java':['java'],'c++':['c++'],'c#':['c#'],'go':['golang','go'],'sql':['sql'],'php':['php'],'ruby':['ruby']},
 'Frontend':{'react':['react','react.js','reactjs','react js'],'angular':['angular'],'vue':['vue','vue.js'],'html':['html'],'css':['css'],'tailwind css':['tailwind css']},
 'Backend':{'node.js':['node.js','nodejs'],'express':['express','express.js'],'fastapi':['fastapi'],'django':['django'],'flask':['flask'],'spring':['spring boot','spring']},
 'Databases':{'mongodb':['mongodb','mongo db'],'postgresql':['postgresql','postgres'],'mysql':['mysql'],'redis':['redis'],'firebase':['firebase']},
 'Cloud and DevOps':{'aws':['aws','amazon web services'],'azure':['azure'],'gcp':['google cloud','gcp'],'docker':['docker'],'kubernetes':['kubernetes','k8s'],'git':['git'],'github':['github']},
 'Data and ML':{'machine learning':['machine learning'],'scikit-learn':['scikit-learn','sklearn'],'pandas':['pandas'],'tensorflow':['tensorflow'],'pytorch':['pytorch'],'nlp':['natural language processing','nlp']}}
ALIASES={a:n for cat in TAXONOMY.values() for n,aliases in cat.items() for a in [n,*aliases]}

def normalize_skill(value:str)->str|None:
 key=re.sub(r'\s+',' ',value.lower().strip()).replace('®','')
 return ALIASES.get(key)

def extract_text(data:bytes,filename:str)->str:
 suffix=filename.lower().rsplit('.',1)[-1] if '.' in filename else ''
 try:
  if suffix=='pdf':
   with fitz.open(stream=data,filetype='pdf') as pdf:
    text='\n'.join(page.get_text('text') for page in pdf)
   if len(text.strip())<20: raise HTTPException(422,'No selectable text found. This appears scanned; OCR is required.')
  elif suffix=='docx':
   doc=Document(io.BytesIO(data));parts=[p.text for p in doc.paragraphs]
   for table in doc.tables: parts.extend(cell.text for row in table.rows for cell in row.cells)
   text='\n'.join(parts)
   if not text.strip(): raise HTTPException(422,'The DOCX contains no readable text.')
  else: raise HTTPException(415,'Only PDF and DOCX resumes are supported.')
 except HTTPException: raise
 except Exception as exc: raise HTTPException(422,'The resume is damaged or could not be read.') from exc
 return re.sub(r'[ \t]+',' ',text).strip()

def parse_resume(text:str)->dict:
 lines=[re.sub(r'\s+',' ',x).strip(' |•\t') for x in text.splitlines() if x.strip()]
 email=re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',text)
 phone=re.search(r'(?<!\w)(?:\+?\d[\d ()-]{8,}\d)',text)
 cgpa=re.search(r'(?i)\b(?:cgpa|cumulative\s+gpa|gpa)\s*[:\-]?\s*(\d(?:\.\d{1,2})?)',text)
 pct=re.search(r'(?i)\b(?:percentage|percent|score)\s*[:\-]?\s*(\d{2}(?:\.\d+)?)\s*%',text)
 year=re.search(r'(?i)(?:graduat(?:ion|e|ing)\s*(?:year)?|class\s+of)\s*[:\-]?\s*(20\d{2})',text)
 name=next((x for x in lines[:8] if 1<len(x.split())<5 and not re.search(r'@|\d|resume|curriculum|linkedin|github',x,re.I)),None)
 skills=[]
 for norm,aliases in ALIASES.items():
  if norm!=aliases: continue
  if re.search(r'(?<![a-z0-9])'+re.escape(norm)+r'(?![a-z0-9])',text,re.I) or any(re.search(r'(?<![a-z0-9])'+re.escape(a)+r'(?![a-z0-9])',text,re.I) for a in [a for a,n in ALIASES.items() if n==norm and a!=norm]): skills.append(norm)
 # Capture text under common resume sections as evidence, without fabricating missing profile fields.
 def section(*names):
  pat=r'(?im)^\s*(?:'+ '|'.join(names)+r')\s*:?\s*$'
  m=re.search(pat,text)
  if not m:return []
  tail=text[m.end():];stop=re.search(r'(?im)^\s*(?:education|experience|internships?|projects?|skills|certifications?)\s*:?\s*$',tail)
  chunk=tail[:stop.start()] if stop else tail[:1000]
  return [x.strip(' •-*') for x in chunk.splitlines() if x.strip()][:12]
 edu=section('education','academic background');projects=section('projects','selected projects');certs=section('certifications','certificates')
 exp=section('experience','work experience','internships?')
 branch=next((b for b in ['computer science','information technology','electronics and communication','electrical engineering','mechanical engineering','civil engineering'] if b in text.lower()),None)
 return {'name':name,'email':email.group(0) if email else None,'phone':phone.group(0).strip() if phone else None,'cgpa':float(cgpa.group(1)) if cgpa else None,'percentage':float(pct.group(1)) if pct else None,'graduationYear':int(year.group(1)) if year else None,'branch':branch,'skills':sorted(set(skills)),'education':edu,'projects':projects,'certifications':certs,'experienceEvidence':exp,'unknownFields':[k for k,v in {'name':name,'email':email,'cgpa':cgpa,'graduationYear':year,'branch':branch}.items() if not v]}

def process_job(job:dict)->dict:
 desc=job.get('description',''); req=job.get('requiredSkills') or []; pref=job.get('preferredSkills') or []
 found=[]
 for key,norm in ALIASES.items():
  if re.search(r'(?<![a-z0-9])'+re.escape(key)+r'(?![a-z0-9])',desc,re.I) and norm not in found:found.append(norm)
 return {'requiredSkills':sorted(set(normalize_skill(s) or s.strip() for s in req)) or found,'preferredSkills':sorted(set(normalize_skill(s) or s.strip() for s in pref)),'minCgpa':job.get('minCgpa'),'branches':job.get('branches') or [],'graduationYears':job.get('graduationYears') or [],'minExperience':job.get('minExperience'),'certifications':job.get('certifications') or []}

def match_resume(text:str,profile:dict,job:dict)->dict:
 criteria=process_job(job);required=criteria['requiredSkills'];preferred=criteria['preferredSkills'];present=set(profile['skills'])
 matched=[s for s in required if (normalize_skill(s) or s) in present];missing=[s for s in required if (normalize_skill(s) or s) not in present];pref_match=[s for s in preferred if (normalize_skill(s) or s) in present]
 desc=job.get('description','');similarity=0.0
 if text.strip() and desc.strip(): similarity=float(cosine_similarity(TfidfVectorizer(ngram_range=(1,2),stop_words='english').fit_transform([text,desc]))[0,1])
 req_score=len(matched)/len(required) if required else 0.0;pref_score=len(pref_match)/len(preferred) if preferred else 0.0
 # Fixed, disclosed components; semantic text similarity contributes at most 20 points.
 score=100*(.65*req_score+.15*pref_score+.20*similarity)
 return {'score':round(score,1),'components':{'requiredSkillCoverage':round(req_score*100,1),'preferredSkillCoverage':round(pref_score*100,1),'tfidfDescriptionSimilarity':round(similarity*100,1)},'matchedSkills':matched,'missingRequiredSkills':missing,'matchedPreferredSkills':pref_match,'explanation':f"Required skills: {len(matched)}/{len(required)} matched. Preferred skills: {len(pref_match)}/{len(preferred)} matched. TF-IDF description similarity: {similarity:.0%}. Score uses 65% required-skill coverage, 15% preferred-skill coverage, and 20% text similarity; it is not an eligibility or hiring decision."}

@app.get('/health')
def health():return {'status':'ok','engine':'skill-normalization+tfidf','ocr':'not_configured'}
@app.post('/parse')
async def parse(file:UploadFile=File(...),x_api_key:str|None=Header(None)):
 _authorize(x_api_key);data=await file.read()
 if len(data)>5*1024*1024:raise HTTPException(413,'File exceeds 5 MB limit.')
 text=extract_text(data,file.filename or '');return {'profile':parse_resume(text),'textLength':len(text),'text':text}
@app.post('/screen')
async def screen(file:UploadFile=File(...),job:str=Form(...),x_api_key:str|None=Header(None)):
 _authorize(x_api_key);data=await file.read()
 if len(data)>5*1024*1024:raise HTTPException(413,'File exceeds 5 MB limit.')
 try:job_data=json.loads(job)
 except Exception as exc:raise HTTPException(400,'Job criteria must be valid JSON.') from exc
 text=extract_text(data,file.filename or '');profile=parse_resume(text)
 return {'profile':profile,'criteria':process_job(job_data),'match':match_resume(text,profile,job_data)}

@app.post('/match')
async def match(payload:dict,x_api_key:str|None=Header(None)):
 _authorize(x_api_key)
 text=payload.get('text') or ''
 profile=payload.get('profile') or {}
 job=payload.get('job') or {}
 if not text.strip() or not isinstance(profile,dict) or not isinstance(job,dict):
  raise HTTPException(422,'A parsed resume text, profile and job are required.')
 return {'criteria':process_job(job),'match':match_resume(text,profile,job)}
def _authorize(candidate):
 key=os.getenv('NLP_API_KEY')
 if key and candidate!=key:raise HTTPException(401,'Invalid service key.')
