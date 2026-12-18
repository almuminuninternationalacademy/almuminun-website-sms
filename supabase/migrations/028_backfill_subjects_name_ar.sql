-- DESTRUCTIVE: NO
-- Migration 028: Backfill Arabic subject names (`public.subjects.name_ar`) for
--                all 68 existing subjects where `name_ar` is currently NULL or empty.
--
-- Safety:
--   - Additive, idempotent backfill inside a single transaction.
--   - Strictly updates ONLY rows where `name_ar IS NULL OR btrim(name_ar) = ''`
--     (NEVER overwrites any Arabic name an administrator has manually edited).
--   - Admins can edit any subject's English or Arabic name anytime from
--     /portal/admin/subjects and changes reflect immediately on all report cards.

BEGIN;

WITH translations(subject_id, name_ar) AS (
  VALUES
    ('7226e45c-6614-4cca-87db-2c2b4e3179b5'::uuid, 'علم الزراعة'),
    ('3b1f535d-0c3a-445d-8296-13756fe56517'::uuid, 'الأدب العربي'),
    ('c9c5ac99-0175-415b-a399-d9bedae074cd'::uuid, 'العدد'),
    ('4a096451-0742-4d7f-8eb2-e30362a38758'::uuid, 'الإملاء'),
    ('9d75cfd0-846d-41ec-b5f2-45a0a58a9066'::uuid, 'الإملاء'),
    ('f106c908-b017-4ef5-bc9f-bf62b74c5c6f'::uuid, 'الخط'),
    ('96fcf3d1-1776-4d42-ac39-0ad67cd46c5d'::uuid, 'المحفوظة'),
    ('8f09d610-02fe-45c2-a1a5-63e3c33345d3'::uuid, 'المطالعة'),
    ('8f3adeae-d9e0-426d-98ca-81087352da5a'::uuid, 'القراءة'),
    ('bab39ec9-4a80-4082-bb52-2a6b754ca938'::uuid, 'الصرف'),
    ('88e4bf10-b59e-40b6-a16c-41cbd0667572'::uuid, 'السيرة النبوية'),
    ('88c1671b-e157-42cc-82f8-c4f03c5133d5'::uuid, 'الأناشيد'),
    ('ab0e13b5-ac1e-4701-bc01-d35785eabeb7'::uuid, 'اللغة العربية'),
    ('9fae7418-0f0a-48fa-82f9-ae8d5f65f8cb'::uuid, 'التعبير'),
    ('45a8cf0f-73bb-4cef-b707-980000740c14'::uuid, 'الأذكار'),
    ('dbf940b9-b839-48a1-8b58-9c8e5d0f39dc'::uuid, 'البلاغة'),
    ('370fe47a-ada1-4853-8419-d907fb8ce0d7'::uuid, 'محو الأمية الرقمية'),
    ('9537e64f-6de8-45a3-a77a-4c6d124167de'::uuid, 'العلوم الأساسية'),
    ('97f0f326-edfc-49b8-b4b8-36db671215a8'::uuid, 'التكنولوجيا الأساسية'),
    ('5ab11774-b412-4a31-b8dc-500d9f20292d'::uuid, 'علم الأحياء'),
    ('7187d574-94b3-47e7-aa12-a9b71fbab401'::uuid, 'علم التجارة'),
    ('12302253-5c12-4594-ad08-f1270d2b8404'::uuid, 'الفنون الإبداعية والثقافية'),
    ('eb43967e-ffd0-43b3-b9e4-7ba7d0b99062'::uuid, 'الكيمياء'),
    ('046efc4b-4530-4d2b-8fa8-3a42430894cb'::uuid, 'التربية المدنية'),
    ('92242edf-5ed4-4398-9097-57cebccee030'::uuid, 'علم التجارة'),
    ('03235096-2c39-4ce3-946e-8305e61b586b'::uuid, 'علم الكمبيوتر'),
    ('af4993c2-a05a-4afe-9dff-a8a7537e90dc'::uuid, 'الفنون الإبداعية'),
    ('fdfeb09e-c0b4-403f-bc2b-560a7cc469ad'::uuid, 'التقنية الرقمية'),
    ('bde0b7f5-1034-45b9-a456-f03d70d7f65f'::uuid, 'الرسم'),
    ('5adb73ea-29f4-458d-8e12-0dbd7d99fead'::uuid, 'علم الاقتصاد'),
    ('f0d15401-7c82-4d50-9e8c-268173f85c1b'::uuid, 'اللغة الإنجليزية'),
    ('e4a4a935-6d6a-4efd-a8a3-da4a7ebd9d06'::uuid, 'الفقه'),
    ('c9a6340c-9abf-4d71-af18-cc976d1fced7'::uuid, 'القرآن الكريم'),
    ('816dca95-7183-4548-b22f-97930d1d199b'::uuid, 'علم السياسة'),
    ('52c18505-bdaa-44f5-ac04-f2093bbc38c3'::uuid, 'الحديث'),
    ('6fd8fc97-9873-4a46-9a6d-332708d6210b'::uuid, 'تحسين الخط'),
    ('019d574a-59ea-4b4d-bd3b-dd0dc4eed9ec'::uuid, 'العادات الصحية'),
    ('6f749edf-e559-4622-9f61-5b1f45367b21'::uuid, 'الحروف الهجائية'),
    ('63d53c0c-ec1f-4f38-ab6c-eb80f3555787'::uuid, 'العلوم المتوسطة'),
    ('da6ff579-1444-46ea-a12a-0b3fd503591d'::uuid, 'الدراسات الإسلامية'),
    ('eb1494b5-2aee-4ada-b422-e471ecb1f447'::uuid, 'الحروف والكتابة'),
    ('48bec938-7437-422b-85f6-7128d5031507'::uuid, 'علم محو الأمية'),
    ('2099ac2d-3096-4c4a-a69c-bfc1e75ddd36'::uuid, 'الأدب الإنجليزي'),
    ('c4f38e3e-17a2-43b3-b1d8-031fbdea8e68'::uuid, 'التسويق'),
    ('fa1355d9-a8c7-4f49-ba6e-562f55b1aa73'::uuid, 'الرياضيات'),
    ('bd16c4c5-62f8-48de-9f1e-9b7a0f14fdce'::uuid, 'النحو'),
    ('7f4f71b4-ea87-43ea-9efd-152955ec113d'::uuid, 'التاريخ النيجيري'),
    ('bf3913d5-125b-4c54-a3f3-5169ff442f7c'::uuid, 'الأرقام والحساب'),
    ('496569d5-e55e-4fa2-9043-7040a66bbb3e'::uuid, 'التربية البدنية والعادات الصحية'),
    ('e2c26aa4-7aee-4370-9d0c-dc04b841b72a'::uuid, 'الصوتيات'),
    ('6be073df-9897-4720-9a62-721764a54fc7'::uuid, 'الفيزياء'),
    ('28555777-fbb7-4bdd-8b09-b4e728edbff7'::uuid, 'أناشيد'),
    ('a2bbe7d4-4cb6-4f64-9502-d455f88ebd73'::uuid, 'مبادئ العلوم'),
    ('a279cb3e-51f0-4b03-a559-b8d5229cfdfd'::uuid, 'الدراسات المهنية'),
    ('ac3f8f9d-537b-4fae-b152-ab8a9d8690c1'::uuid, 'علم المنطق الكمي'),
    ('57156871-9437-4073-b64f-2b86cdca639c'::uuid, 'المطالعة'),
    ('6fcdeb40-d9fe-4dfc-99f3-e4fb2822b62b'::uuid, 'الصرف'),
    ('80ac4a4c-c859-4b8f-a12d-4234c8dc92ed'::uuid, 'السيرة النبوية'),
    ('b6e8e737-dbe2-4db3-ba61-c60178fa5c20'::uuid, 'الدراسات الاجتماعية والمواطنة'),
    ('4e9d112b-060d-4f6d-8803-8a71efee614d'::uuid, 'العادات الاجتماعية'),
    ('aa89e965-ba30-41c9-aaf4-f7f6e82bfef5'::uuid, 'العلوم الاجتماعية'),
    ('5d8b156c-113f-4a1e-9c6e-8cb383bee30d'::uuid, 'التعبير'),
    ('da32c456-4604-4352-b5da-3a5dcaeb4c1a'::uuid, 'التفسير'),
    ('642fa403-7320-4521-af0b-7a0a2b162a67'::uuid, 'التجويد'),
    ('60303773-cf4f-48ce-9dcb-ade87a7a6a4c'::uuid, 'التوحيد'),
    ('6e1ab1e4-8cef-492e-82c2-87cc6e65d2b1'::uuid, 'علوم القرآن'),
    ('9827bb67-83b0-4c3d-8d13-7a5d1b7248d2'::uuid, 'علم المنطق اللفظي'),
    ('3d139fbf-4597-415c-9ce1-47956b1d56b4'::uuid, 'علم الحيوان')
)
UPDATE public.subjects AS s
SET name_ar = t.name_ar
FROM translations AS t
WHERE s.id = t.subject_id
  AND (s.name_ar IS NULL OR btrim(s.name_ar) = '');

COMMIT;
