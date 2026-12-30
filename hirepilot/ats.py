"""Rank verified resume content without inferring experience from job ads."""
import re
from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches

HEADINGS = ["PROFESSIONAL SUMMARY", "TECHNICAL SKILLS", "PROFESSIONAL EXPERIENCE",
            "DATA ENGINEERING PROJECTS", "CERTIFICATIONS", "EDUCATION"]
TERMS = {
    "Azure Data Factory": ["ADF"], "Azure Data Lake Storage": ["ADLS"],
    "Azure Databricks": ["Databricks"], "Synapse Analytics": ["Synapse"],
    "Microsoft Fabric": ["Fabric"], "Apache Spark": ["Spark"],
    "Azure": [], "Power BI": [], "SQL": [], "Python": [], "PySpark": [],
    "Delta Lake": [], "Kafka": [], "ETL": [], "CDC": [], "PostgreSQL": [],
    "Excel": [], "Airflow": [], "Snowflake": [], "Scala": [], "AWS": [],
    "GCP": [], "dbt": [], "Git": [], "Unity Catalog": [], "OneLake": [],
    "SQL Server": [], "MySQL": [], "Data validation": [], "SCD": []
}

def keywords(text):
    return {term.lower() for term, aliases in TERMS.items()
            if any(re.search(r'\b' + re.escape(word) + r'\b', text, re.I)
                   for word in [term] + aliases)}

def tailor(cv, jd):
    parts = re.split(r'(?m)^(' + '|'.join(HEADINGS) + r') *$', cv)
    if parts[1::2] != HEADINGS:
        raise ValueError('Use the six headings in resume.example.txt in order.')
    data = dict(zip(parts[1::2], (x.strip() for x in parts[2::2])))
    wanted = keywords(jd)
    def rank(block):
        return -len(wanted & keywords(block))
    skills = data[HEADINGS[1]].splitlines()
    data[HEADINGS[1]] = '\n'.join(sorted(skills, key=rank))
    projects = re.split(r'\n(?=[^\s•-])', data[HEADINGS[3]])
    data[HEADINGS[3]] = '\n'.join(sorted(projects, key=rank))
    summary = ' '.join(data[HEADINGS[0]].split())
    first = re.split(r'(?<=\.)\s+', summary, maxsplit=1)[0]
    # Use only literal skill names present in the candidate's own skills section.
    matches = [term for term in TERMS if term.lower() in wanted and
               re.search(r'\b'+re.escape(term)+r'\b', data[HEADINGS[1]], re.I)]
    data[HEADINGS[0]] = first + (' Relevant skills include ' + ', '.join(matches[:5]) + '.' if matches else '')
    return parts[0].strip() + ''.join('\n\n'+h+'\n'+data[h] for h in HEADINGS)

def write_resume(cv, jd, base):
    base = Path(base)
    body = tailor(cv, jd)
    doc = Document()
    section = doc.sections[0]
    section.left_margin = section.right_margin = Inches(.65)
    section.top_margin = section.bottom_margin = Inches(.55)
    normal = doc.styles['Normal']
    normal.font.name = 'Calibri'
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(3)
    normal.paragraph_format.line_spacing = 1.04
    for i, line in enumerate(body.splitlines()):
        if not line.strip():
            continue
        if line.startswith(' ') and doc.paragraphs:
            doc.paragraphs[-1].add_run(' ' + line.strip())
            continue
        p = doc.add_paragraph()
        run = p.add_run(line)
        if i == 0 or line in HEADINGS:
            run.bold = True
            run.font.size = Pt(17 if i == 0 else 12)
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_before = Pt(6)
    path = base.with_suffix('.docx')
    doc.save(path)
    check = Document(path)
    if check.tables or ' '.join(p.text for p in check.paragraphs).split() != body.split():
        raise ValueError('DOCX text verification failed')
    available, wanted = keywords(cv), keywords(jd)
    report = 'Recognized matching terms: ' + ', '.join(sorted(available & wanted))
    report += '\nUnverified terms excluded: ' + ', '.join(sorted(wanted - available))
    report += '\nSingle column, searchable text, no tables. No employer ATS score inferred.'
    base.with_suffix('.txt').write_text(report, encoding='utf8')
    return body
