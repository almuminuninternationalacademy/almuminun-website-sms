import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../../../core/database/hive_service.dart';
import '../repositories/auth_repository.dart';
import 'auth_state.dart';

/// Provider for the AuthRepository instance.
final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return SupabaseAuthRepository();
});

/// StateNotifier that manages authentication state, session restore, and login/logout.
class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier({required AuthRepository authRepository})
      : _repository = authRepository,
        super(const AuthInitial());

  final AuthRepository _repository;

  /// Attempts to restore an existing session from local storage on app launch.
  Future<void> restoreSession() async {
    state = const AuthLoading(message: 'Restoring session...');

    try {
      final session = _repository.currentSession;
      final user = _repository.currentUser;

      if (session == null || user == null) {
        state = const Unauthenticated();
        return;
      }

      await _loadProfileAndAuthorize(user, session);
    } catch (e) {
      state = AuthError('Failed to restore session: ${e.toString()}');
    }
  }

  /// Sign in teacher with email and password against Supabase Auth.
  Future<bool> signIn({
    required String email,
    required String password,
  }) async {
    state = const AuthLoading(message: 'Authenticating teacher credentials...');

    try {
      final response = await _repository.signInWithPassword(
        email: email,
        password: password,
      );

      final user = response.user;
      final session = response.session;

      if (user == null) {
        state = const AuthError('Authentication failed: no user returned.');
        return false;
      }

      return await _loadProfileAndAuthorize(user, session);
    } on AuthException catch (e) {
      state = AuthError(e.message);
      return false;
    } catch (e) {
      state = AuthError('An unexpected error occurred: ${e.toString()}');
      return false;
    }
  }

  /// Private helper to fetch profile, enforce teacher role check, and promote to Authenticated.
  Future<bool> _loadProfileAndAuthorize(User user, Session? session) async {
    final profile = await _repository.fetchProfile(user.id, email: user.email);

    if (profile == null) {
      await _repository.signOut();
      state = const AuthError(
        'Staff profile not found. Please contact the school administration office.',
      );
      return false;
    }

    // Role verification: strictly require teacher (or admin)
    if (profile.role != 'teacher' && profile.role != 'admin') {
      await _repository.signOut();
      state = const AuthError(
        'Access restricted. The mobile app is reserved for teachers and academic staff.',
      );
      return false;
    }

    final formMasterClasses = await _repository.fetchFormMasterClasses(user.id);
    final subjectCount = await _repository.fetchSubjectAssignmentCount(user.id);

    state = Authenticated(
      user: user,
      profile: profile,
      session: session,
      formMasterClasses: formMasterClasses,
      subjectAssignmentCount: subjectCount,
    );
    return true;
  }

  /// Sign out current teacher, purge Hive caches, and clear session state.
  Future<void> signOut() async {
    state = const AuthLoading(message: 'Signing out...');
    try {
      await _repository.signOut();
      await HiveService.clearAllBoxes();
    } finally {
      state = const Unauthenticated();
    }
  }

  /// Clear any error message and return to unauthenticated state.
  void clearError() {
    if (state is AuthError) {
      state = const Unauthenticated();
    }
  }
}

/// Riverpod provider for the AuthNotifier.
final authNotifierProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final repository = ref.watch(authRepositoryProvider);
  return AuthNotifier(authRepository: repository);
});
