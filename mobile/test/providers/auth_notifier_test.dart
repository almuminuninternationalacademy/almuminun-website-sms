import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../mocks/fake_auth_repository.dart';

void main() {
  group('AuthNotifier State Transitions & Session Tests', () {
    late FakeAuthRepository fakeRepo;
    late AuthNotifier notifier;

    setUp(() {
      fakeRepo = FakeAuthRepository();
      notifier = AuthNotifier(authRepository: fakeRepo);
    });

    test('initial state is AuthInitial', () {
      expect(notifier.state, isA<AuthInitial>());
    });

    test('restoreSession transitions to Unauthenticated when no stored session', () async {
      await notifier.restoreSession();

      expect(notifier.state, isA<Unauthenticated>());
    });

    test('restoreSession transitions to Authenticated when valid teacher session exists', () async {
      final user = User(
        id: 'teacher-1',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: DateTime.now().toIso8601String(),
        email: 'teacher@almuminun.sch.ng',
      );
      final session = Session(
        accessToken: 'valid-token',
        tokenType: 'bearer',
        user: user,
      );
      const profile = UserProfile(
        id: 'teacher-1',
        fullName: 'Ustaz Ahmad',
        role: 'teacher',
        jobTitle: 'Form Master JSS 1',
        sectionScope: 'secondary',
      );

      fakeRepo.setSession(session, user);
      fakeRepo.profileToReturn = profile;
      fakeRepo.formMasterClasses = ['JSS 1'];
      fakeRepo.subjectCount = 3;

      await notifier.restoreSession();

      expect(notifier.state, isA<Authenticated>());
      final auth = notifier.state as Authenticated;
      expect(auth.profile.fullName, equals('Ustaz Ahmad'));
      expect(auth.profile.role, equals('teacher'));
      expect(auth.formMasterClasses, contains('JSS 1'));
      expect(auth.subjectAssignmentCount, equals(3));
    });

    test('signIn succeeds with valid teacher credentials', () async {
      const profile = UserProfile(
        id: 'teacher-2',
        fullName: 'Mallam Sani',
        role: 'teacher',
      );
      fakeRepo.profileToReturn = profile;

      final success = await notifier.signIn(
        email: 'sani@almuminun.sch.ng',
        password: 'password123',
      );

      expect(success, isTrue);
      expect(notifier.state, isA<Authenticated>());
      final auth = notifier.state as Authenticated;
      expect(auth.profile.fullName, equals('Mallam Sani'));
      expect(fakeRepo.lastSignedInEmail, equals('sani@almuminun.sch.ng'));
    });

    test('signIn fails with AuthException (invalid password) and sets AuthError', () async {
      fakeRepo.signInException = const AuthException('Invalid login credentials');

      final success = await notifier.signIn(
        email: 'teacher@almuminun.sch.ng',
        password: 'wrongpassword',
      );

      expect(success, isFalse);
      expect(notifier.state, isA<AuthError>());
      final error = notifier.state as AuthError;
      expect(error.message, contains('Invalid login credentials'));
    });

    test('signIn rejects non-teacher role (parent) and signs out', () async {
      const parentProfile = UserProfile(
        id: 'parent-1',
        fullName: 'Hajiya Fatima',
        role: 'parent',
      );
      fakeRepo.profileToReturn = parentProfile;

      final success = await notifier.signIn(
        email: 'parent@gmail.com',
        password: 'password123',
      );

      expect(success, isFalse);
      expect(fakeRepo.signOutCalled, isTrue);
      expect(notifier.state, isA<AuthError>());
      final error = notifier.state as AuthError;
      expect(error.message, contains('reserved for teachers'));
    });

    test('signOut terminates session and transitions to Unauthenticated', () async {
      const profile = UserProfile(
        id: 'teacher-1',
        fullName: 'Teacher',
        role: 'teacher',
      );
      fakeRepo.profileToReturn = profile;

      await notifier.signIn(
        email: 'teacher@almuminun.sch.ng',
        password: 'password123',
      );
      expect(notifier.state, isA<Authenticated>());

      await notifier.signOut();
      expect(fakeRepo.signOutCalled, isTrue);
      expect(notifier.state, isA<Unauthenticated>());
    });

    test('clearError resets state from AuthError to Unauthenticated', () async {
      fakeRepo.signInException = const AuthException('Network error');
      await notifier.signIn(email: 'test@test.com', password: '123');

      expect(notifier.state, isA<AuthError>());

      notifier.clearError();
      expect(notifier.state, isA<Unauthenticated>());
    });
  });
}

