import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/user_profile.dart';

/// Contract for authentication and profile operations.
abstract class AuthRepository {
  Session? get currentSession;
  User? get currentUser;

  Future<AuthResponse> signInWithPassword({
    required String email,
    required String password,
  });

  Future<void> signOut();

  Future<UserProfile?> fetchProfile(String userId, {String? email});

  Future<List<String>> fetchFormMasterClasses(String teacherId);

  Future<int> fetchSubjectAssignmentCount(String teacherId);
}

/// Concrete Supabase implementation of AuthRepository.
class SupabaseAuthRepository implements AuthRepository {
  SupabaseAuthRepository({SupabaseClient? client})
      : _client = client ?? Supabase.instance.client;

  final SupabaseClient _client;

  @override
  Session? get currentSession => _client.auth.currentSession;

  @override
  User? get currentUser => _client.auth.currentUser;

  @override
  Future<AuthResponse> signInWithPassword({
    required String email,
    required String password,
  }) async {
    return _client.auth.signInWithPassword(
      email: email.trim(),
      password: password,
    );
  }

  @override
  Future<void> signOut() async {
    await _client.auth.signOut();
  }

  @override
  Future<UserProfile?> fetchProfile(String userId, {String? email}) async {
    final data = await _client
        .from('profiles')
        .select()
        .eq('id', userId)
        .maybeSingle();

    if (data == null) return null;
    return UserProfile.fromJson(data, email: email);
  }

  @override
  Future<List<String>> fetchFormMasterClasses(String teacherId) async {
    try {
      final rows = await _client
          .from('class_teachers')
          .select('classes(name)')
          .eq('teacher_id', teacherId);

      final classNames = <String>[];
      for (final row in rows) {
        final classData = row['classes'] as Map<String, dynamic>?;
        if (classData != null && classData['name'] != null) {
          classNames.add(classData['name'] as String);
        }
      }
      return classNames;
    } catch (_) {
      return [];
    }
  }

  @override
  Future<int> fetchSubjectAssignmentCount(String teacherId) async {
    try {
      final rows = await _client
          .from('teacher_subject_assignments')
          .select('id')
          .eq('teacher_id', teacherId);

      return rows.length;
    } catch (_) {
      return 0;
    }
  }
}

