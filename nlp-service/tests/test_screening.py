import io
import fitz
from docx import Document
from fastapi.testclient import TestClient
from app.main import app, extract_text, match_resume, parse_resume, process_job

client=TestClient(app)
RESUME='''Aarav Mehta\naarav.mehta@example.edu | +91 9876543210\nEducation\nB.Tech Computer Science, Example Institute\nCGPA: 8.4\nGraduation Year: 2026\nSkills\nReact.js, NodeJS, Mongo DB, JavaScript, Python\nProjects\nCampus hiring portal built with React, Node.js and MongoDB\nCertifications\nAWS Cloud Practitioner'''
JOB={'description':'Build a web application using React and Node.js. Work with MongoDB and cloud services.','requiredSkills':['React JS','Node.js','Mongo DB','Docker'],'preferredSkills':['AWS'],'minCgpa':7.0}

def pdf_bytes(text):
 doc=fitz.open();page=doc.new_page();page.insert_text((72,72),text);data=doc.tobytes();doc.close();return data
def docx_bytes(text):
 doc=Document()
 for line in text.splitlines():doc.add_paragraph(line)
 out=io.BytesIO();doc.save(out);return out.getvalue()

def test_extract_pdf_and_normalize_resume_fields():
 text=extract_text(pdf_bytes(RESUME),'sample.pdf');profile=parse_resume(text)
 assert profile['name']=='Aarav Mehta' and profile['email']=='aarav.mehta@example.edu'
 assert profile['cgpa']==8.4 and profile['graduationYear']==2026
 assert {'react','node.js','mongodb','javascript','python'}.issubset(profile['skills'])

def test_extract_docx_and_job_matching_explainability():
 text=extract_text(docx_bytes(RESUME),'sample.docx');profile=parse_resume(text);match=match_resume(text,profile,JOB)
 assert set(match['matchedSkills'])=={'react','node.js','mongodb'}
 assert match['missingRequiredSkills']==['docker']
 assert match['matchedPreferredSkills']==['aws']
 assert match['score']==round(match['score'],1) and 0<=match['score']<=100
 assert '65%' in match['explanation'] and match['components']['requiredSkillCoverage']==75.0

def test_job_description_processes_aliases():
 criteria=process_job({'description':'We use React.js and PostgreSQL','requiredSkills':['React JS','Postgres']})
 assert criteria['requiredSkills']==['postgresql','react']

def test_scanned_pdf_reports_ocr_required():
 import pytest
 from fastapi import HTTPException
 with pytest.raises(HTTPException,match='OCR is required'):
  extract_text(pdf_bytes('x'),'scan.pdf')

def test_api_parse_and_screen_real_documents():
 response=client.post('/parse',files={'file':('resume.docx',docx_bytes(RESUME),'application/vnd.openxmlformats-officedocument.wordprocessingml.document')})
 assert response.status_code==200 and response.json()['profile']['email']=='aarav.mehta@example.edu'
 screened=client.post('/screen',files={'file':('resume.pdf',pdf_bytes(RESUME),'application/pdf')},data={'job':__import__('json').dumps(JOB)})
 assert screened.status_code==200 and screened.json()['match']['missingRequiredSkills']==['docker']
