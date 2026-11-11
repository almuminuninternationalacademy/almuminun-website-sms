import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/providers/auth_notifier.dart';
import '../../features/auth/providers/auth_state.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/splash_screen.dart';
import '../../features/attendance/screens/attendance_screen.dart';
import '../../features/enrollment/screens/enrollment_view_screen.dart';
import '../../features/home/screens/home_screen.dart';
import '../../features/remarks/screens/remarks_screen.dart';
import '../../features/scores/screens/scoresheet_screen.dart';

/// Notifier bridging Riverpod AuthNotifier updates with GoRouter's refreshListenable.
class GoRouterRefreshNotifier extends ChangeNotifier {
  GoRouterRefreshNotifier(Ref ref) {
    ref.listen<AuthState>(authNotifierProvider, (_, __) {
      notifyListeners();
    });
  }
}

final routerRefreshNotifierProvider = Provider<GoRouterRefreshNotifier>((ref) {
  return GoRouterRefreshNotifier(ref);
});

/// Central GoRouter configuration with reactive authentication route guards.
final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = ref.watch(routerRefreshNotifierProvider);

  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: refreshNotifier,
    redirect: (BuildContext context, GoRouterState state) {
      final authState = ref.read(authNotifierProvider);
      final currentLoc = state.matchedLocation;

      final isSplash = currentLoc == '/splash';
      final isLogin = currentLoc == '/login';

      switch (authState) {
        case AuthInitial():
          return isSplash ? null : '/splash';
        case AuthLoading():
          return null; // Maintain current screen while loading
        case Unauthenticated():
        case AuthError():
          return isLogin ? null : '/login';
        case Authenticated():
          return (isSplash || isLogin) ? '/home' : null;
      }
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (context, state) => const SplashScreen(),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/home',
        builder: (context, state) => const HomeScreen(),
      ),
      GoRoute(
        path: '/attendance',
        builder: (context, state) {
          final classId = state.uri.queryParameters['classId'];
          return AttendanceScreen(initialClassId: classId);
        },
      ),
      GoRoute(
        path: '/enrollments',
        builder: (context, state) {
          final classId = state.uri.queryParameters['classId'];
          return EnrollmentViewScreen(initialClassId: classId);
        },
      ),
      GoRoute(
        path: '/remarks',
        builder: (context, state) {
          final classId = state.uri.queryParameters['classId'];
          return RemarksScreen(initialClassId: classId);
        },
      ),
      GoRoute(
        path: '/scores',
        builder: (context, state) {
          final assignmentId = state.uri.queryParameters['assignmentId'];
          return ScoresheetScreen(initialAssignmentId: assignmentId);
        },
      ),
    ],
  );
});
