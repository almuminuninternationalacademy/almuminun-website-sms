import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/repositories/auth_repository.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// Test double implementing AuthRepository without hitting external network.
class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({
    Session? initialSession,
    User? initialUser,
    UserProfile? initialProfile,
    List<String> initialFormMasterClasses = const [],
    int initialSubjectCount = 0,
    this.signInException,
  })  : _currentSession = initialSession,
        _currentUser = initialUser,
        profileToReturn = initialProfile,
        formMasterClasses = initialFormMasterClasses,
        subjectCount = initialSubjectCount;

  Session? _currentSession;
  User? _currentUser;
  UserProfile? profileToReturn;
  List<String> formMasterClasses;
  int subjectCount;
  Exception? signInException;

  bool signOutCalled = false;
  String? lastSignedInEmail;
  String? lastSignedInPassword;

  @override
  Session? get currentSession => _currentSession;

  @override
  User? get currentUser => _currentUser;

  void setSession(Session? session, User? user) {
    _currentSession = session;
    _currentUser = user;
  }

  @override
  Future<AuthResponse> signInWithPassword({
    required String email,
    required String password,
  }) async {
    lastSignedInEmail = email;
    lastSignedInPassword = password;

    if (signInException != null) {
      throw signInException!;
    }

    final user = _currentUser ??
        User(
          id: 'test-user-id',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: DateTime.now().toIso8601String(),
          email: email,
        );

    final session = _currentSession ??
        Session(
          accessToken: 'fake-access-token',
          tokenType: 'bearer',
          user: user,
        );

    _currentUser = user;
    _currentSession = session;

    return AuthResponse(session: session, user: user);
  }

  @override
  Future<void> signOut() async {
    signOutCalled = true;
    _currentSession = null;
    _currentUser = null;
  }

  @override
  Future<UserProfile?> fetchProfile(String userId, {String? email}) async {
    return profileToReturn;
  }

  @override
  Future<List<String>> fetchFormMasterClasses(String teacherId) async {
    return formMasterClasses;
  }

  @override
  Future<int> fetchSubjectAssignmentCount(String teacherId) async {
    return subjectCount;
  }
}
