import 'package:almuminun_mobile/core/router/app_router.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../mocks/fake_auth_repository.dart';

void main() {
  group('GoRouter Auth Redirect & Guarding Tests', () {
    late FakeAuthRepository fakeRepo;

    setUp(() {
      fakeRepo = FakeAuthRepository();
    });

    testWidgets('redirects unauthenticated users to /login', (tester) async {
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(fakeRepo),
        ],
      );
      addTearDown(container.dispose);

      container.read(authNotifierProvider.notifier).state =
          const Unauthenticated();

      final router = container.read(appRouterProvider);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(router.routeInformationProvider.value.uri.path, equals('/login'));

      // Protected route access is intercepted and redirected
      router.go('/home');
      await tester.pumpAndSettle();

      expect(router.routeInformationProvider.value.uri.path, equals('/login'));
    });

    testWidgets('redirects authenticated users away from /login to /home',
        (tester) async {
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(fakeRepo),
        ],
      );
      addTearDown(container.dispose);

      final user = User(
        id: 'u-1',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: DateTime.now().toIso8601String(),
        email: 'teacher@almuminun.sch.ng',
      );
      const profile = UserProfile(
        id: 'u-1',
        fullName: 'Teacher',
        role: 'teacher',
      );

      container.read(authNotifierProvider.notifier).state = Authenticated(
        user: user,
        profile: profile,
      );

      final router = container.read(appRouterProvider);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(router.routeInformationProvider.value.uri.path, equals('/home'));

      // Authenticated users trying to access /login get sent to /home
      router.go('/login');
      await tester.pumpAndSettle();

      expect(router.routeInformationProvider.value.uri.path, equals('/home'));
    });

    testWidgets('redirects initial boot state to /splash', (tester) async {
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(fakeRepo),
        ],
      );
      addTearDown(container.dispose);

      container.read(authNotifierProvider.notifier).state = const AuthInitial();

      final router = container.read(appRouterProvider);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            routerConfig: router,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      expect(router.routeInformationProvider.value.uri.path, equals('/splash'));

      // Trying to navigate to /home while still in AuthInitial redirects to /splash
      router.go('/home');
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      expect(router.routeInformationProvider.value.uri.path, equals('/splash'));
    });
  });
}
