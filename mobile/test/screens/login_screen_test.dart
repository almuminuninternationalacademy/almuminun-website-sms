import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/auth/screens/login_screen.dart';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import '../mocks/fake_auth_repository.dart';

void main() {
  group('LoginScreen Widget Tests', () {
    late FakeAuthRepository fakeRepo;

    setUp(() {
      fakeRepo = FakeAuthRepository();
    });

    Widget createTestWidget({AuthState? initialState}) {
      return ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(fakeRepo),
        ],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Builder(
            builder: (context) {
              return const LoginScreen();
            },
          ),
        ),
      );
    }

    testWidgets('renders all essential login elements', (tester) async {
      await tester.pumpWidget(createTestWidget());
      await tester.pump();

      expect(find.text('Al-Mu’minun Academy'), findsOneWidget);
      expect(find.text('Teacher & Academic Staff Portal'), findsOneWidget);
      expect(find.text('Sign In'), findsNWidgets(2)); // Card title + Button text
      expect(find.byType(TextFormField), findsNWidgets(2)); // Email & Password
      expect(find.text('Email Address'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
    });

    testWidgets('triggers validation errors on empty submission', (tester) async {
      await tester.pumpWidget(createTestWidget());
      await tester.pump();

      // Tap Sign In button with empty fields
      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pump();

      expect(find.text('Please enter your email address.'), findsOneWidget);
      expect(find.text('Please enter your password.'), findsOneWidget);
    });

    testWidgets('triggers format validation for invalid email', (tester) async {
      await tester.pumpWidget(createTestWidget());
      await tester.pump();

      await tester.enterText(
        find.byType(TextFormField).first,
        'invalid-email',
      );
      await tester.enterText(
        find.byType(TextFormField).last,
        'validPassword123',
      );

      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pump();

      expect(find.text('Please enter a valid email format.'), findsOneWidget);
    });

    testWidgets('displays error alert when AuthError is present', (tester) async {
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(fakeRepo),
        ],
      );
      addTearDown(container.dispose);

      container.read(authNotifierProvider.notifier).state =
          const AuthError('Invalid teacher email or password.');

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const MaterialApp(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: LoginScreen(),
          ),
        ),
      );
      await tester.pump();

      expect(find.text('Invalid teacher email or password.'), findsOneWidget);
    });
  });
}

