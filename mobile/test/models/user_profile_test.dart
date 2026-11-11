import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('UserProfile Model', () {
    test('correctly parses full JSON profile data', () {
      final json = {
        'id': 'teacher-uuid-1234',
        'full_name': 'Ustaz Ahmad Ibrahim',
        'role': 'teacher',
        'job_title': 'Senior Islamic Studies Instructor',
        'section_scope': 'secondary',
        'phone': '08012345678',
        'created_at': '2026-10-06T12:00:00Z',
      };

      final profile = UserProfile.fromJson(json, email: 'ahmad@almuminun.sch.ng');

      expect(profile.id, equals('teacher-uuid-1234'));
      expect(profile.fullName, equals('Ustaz Ahmad Ibrahim'));
      expect(profile.role, equals('teacher'));
      expect(profile.email, equals('ahmad@almuminun.sch.ng'));
      expect(profile.jobTitle, equals('Senior Islamic Studies Instructor'));
      expect(profile.sectionScope, equals('secondary'));
      expect(profile.phone, equals('08012345678'));
      expect(profile.createdAt, isNotNull);
      expect(profile.isTeacher, isTrue);
      expect(profile.isAdmin, isFalse);
    });

    test('correctly handles nullable fields and defaults', () {
      final json = {
        'id': 'teacher-uuid-min',
        'role': 'admin',
      };

      final profile = UserProfile.fromJson(json);

      expect(profile.id, equals('teacher-uuid-min'));
      expect(profile.fullName, equals('Staff Member'));
      expect(profile.role, equals('admin'));
      expect(profile.isTeacher, isFalse);
      expect(profile.isAdmin, isTrue);
      expect(profile.email, isNull);
      expect(profile.jobTitle, isNull);
      expect(profile.sectionScope, isNull);
    });

    test('serializes to JSON accurately', () {
      const profile = UserProfile(
        id: 'uuid-1',
        fullName: 'Malam Yusuf',
        role: 'teacher',
        email: 'yusuf@almuminun.sch.ng',
        jobTitle: 'Form Master',
        sectionScope: 'primary',
      );

      final json = profile.toJson();

      expect(json['id'], equals('uuid-1'));
      expect(json['full_name'], equals('Malam Yusuf'));
      expect(json['role'], equals('teacher'));
      expect(json['email'], equals('yusuf@almuminun.sch.ng'));
      expect(json['job_title'], equals('Form Master'));
      expect(json['section_scope'], equals('primary'));
    });

    test('copyWith updates specified fields only', () {
      const profile = UserProfile(
        id: 'uuid-1',
        fullName: 'Malam Yusuf',
        role: 'teacher',
      );

      final updated = profile.copyWith(
        fullName: 'Dr. Yusuf Abdussalam',
        role: 'admin',
      );

      expect(updated.id, equals('uuid-1'));
      expect(updated.fullName, equals('Dr. Yusuf Abdussalam'));
      expect(updated.role, equals('admin'));
    });
  });
}

