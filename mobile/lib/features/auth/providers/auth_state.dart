import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/user_profile.dart';

/// Represents the possible authentication states of the mobile client.
sealed class AuthState {
  const AuthState();
}

/// App launch before session check commences.
class AuthInitial extends AuthState {
  const AuthInitial();
}

/// Active authentication or session verification in progress.
class AuthLoading extends AuthState {
  const AuthLoading({this.message = 'Please wait...'});
  final String message;
}

/// Successfully authenticated with a verified teacher/staff profile.
class Authenticated extends AuthState {
  const Authenticated({
    required this.user,
    required this.profile,
    this.session,
    this.formMasterClasses = const [],
    this.subjectAssignmentCount = 0,
  });

  final User user;
  final UserProfile profile;
  final Session? session;
  final List<String> formMasterClasses;
  final int subjectAssignmentCount;
}

/// User is signed out or token is invalid/expired.
class Unauthenticated extends AuthState {
  const Unauthenticated({this.message});
  final String? message;
}

/// An authentication error occurred (e.g. invalid credentials, restricted role).
class AuthError extends AuthState {
  const AuthError(this.message);
  final String message;
}

