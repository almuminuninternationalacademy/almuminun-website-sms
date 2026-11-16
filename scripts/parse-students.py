import zipfile
import xml.etree.ElementTree as ET
import json
import re

excel_path = r"c:\Users\HP\Desktop\Al-Muminun_Teacher_Student_Data.xlsx"

with zipfile.ZipFile(excel_path, 'r') as z:
    shared_strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        ss_xml = z.read('xl/sharedStrings.xml')
        ss_tree = ET.fromstring(ss_xml)
        for si in ss_tree.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}si'):
            text_parts = [t.text or '' for t in si.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')]
            shared_strings.append(''.join(text_parts))

    sheet_xml = z.read('xl/worksheets/sheet1.xml')
    sheet_tree = ET.fromstring(sheet_xml)
    
    rows = []
    for row in sheet_tree.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row'):
        row_dict = {}
        for c in row.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
            ref = c.attrib.get('r', '')
            col = re.match(r'([A-Z]+)', ref).group(1) if ref else ''
            t = c.attrib.get('t', '')
            is_elem = c.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}is')
            if is_elem is not None:
                val = ''.join([elem.text or '' for elem in is_elem.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')])
            else:
                v_elem = c.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
                v = v_elem.text if v_elem is not None else ''
                if t == 's' and v.isdigit() and int(v) < len(shared_strings):
                    val = shared_strings[int(v)]
                else:
                    val = v
            row_dict[col] = val.strip() if isinstance(val, str) else val
        rows.append(row_dict)

print(f"Total rows parsed: {len(rows)}")
header = rows[0]
print(f"Header: {header}")

students = []
for r in rows[1:]:
    name = r.get('A', '')
    class_name = r.get('B', '')
    year_str = r.get('C', '')
    form_master = r.get('D', '')
    if name:
        students.append({
            'name': name,
            'class_name': class_name,
            'enrollment_year': int(year_str) if year_str and year_str.isdigit() else 2026,
            'form_master': form_master
        })

print(f"Total students: {len(students)}")

classes = {}
for s in students:
    c = s['class_name']
    classes[c] = classes.get(c, 0) + 1

print("\nStudent counts by class:")
for c, cnt in sorted(classes.items()):
    print(f"  {c}: {cnt}")

years = {}
for s in students:
    y = s['enrollment_year']
    years[y] = years.get(y, 0) + 1
print("\nStudent counts by enrollment year:")
for y, cnt in sorted(years.items()):
    print(f"  {y}: {cnt}")

with open(r"c:\Users\HP\Documents\almuminun\scripts\students.json", "w", encoding="utf-8") as f:
    json.dump(students, f, indent=2)

print("\nSaved to scripts/students.json")

