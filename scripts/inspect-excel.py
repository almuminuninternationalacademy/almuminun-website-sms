import zipfile
import xml.etree.ElementTree as ET
import os

excel_path = r"c:\Users\HP\Desktop\Al-Muminun_Teacher_Student_Data.xlsx"

with zipfile.ZipFile(excel_path, 'r') as z:
    print("Files in zip:")
    for f in z.namelist():
        print(f"  {f}")
    
    # Read shared strings if present
    shared_strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        ss_xml = z.read('xl/sharedStrings.xml')
        ss_tree = ET.fromstring(ss_xml)
        for si in ss_tree.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}si'):
            text_parts = [t.text or '' for t in si.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')]
            shared_strings.append(''.join(text_parts))
    print(f"Shared strings count: {len(shared_strings)}")

    # For sheet1.xml (Students)
    for sheet_name, sheet_path in [("Students", "xl/worksheets/sheet1.xml"), ("Teachers", "xl/worksheets/sheet2.xml")]:
        if sheet_path in z.namelist():
            print(f"\n==================== {sheet_name} ({sheet_path}) ====================")
            sheet_xml = z.read(sheet_path)
            sheet_tree = ET.fromstring(sheet_xml)
            row_count = 0
            for row in sheet_tree.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row'):
                row_num = row.attrib.get('r', '')
                cells = []
                for c in row.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
                    ref = c.attrib.get('r', '')
                    t = c.attrib.get('t', '')
                    # Check for inline string <is><t>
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
                    cells.append((ref, val))
                row_count += 1
                if row_count <= 25 or row_count % 50 == 0:
                    print(f"Row {row_num}: {cells}")
            print(f"Total rows in {sheet_name}: {row_count}")
