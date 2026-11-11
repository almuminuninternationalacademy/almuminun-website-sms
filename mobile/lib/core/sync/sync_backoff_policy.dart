/// Policy defining retry backoff intervals, execution checks,
/// and terminal error detection for offline write queues.
class SyncBackoffPolicy {
  const SyncBackoffPolicy._();

  /// Backoff durations:
  /// - Attempt 0: 0s (initial attempt)
  /// - Attempt 1: 30s
  /// - Attempt 2: 2m (120s)
  /// - Attempt 3+: 10m (600s, capped)
  static Duration getBackoffDuration(int retryCount) {
    if (retryCount <= 0) {
      return Duration.zero;
    } else if (retryCount == 1) {
      return const Duration(seconds: 30);
    } else if (retryCount == 2) {
      return const Duration(minutes: 2);
    } else {
      return const Duration(minutes: 10);
    }
  }

  /// Evaluates whether an item should be attempted in the current flush cycle.
  ///
  /// - [isManual] == true: ALWAYS attempts immediately, bypassing backoff.
  /// - [retryCount] <= 0 or [lastAttemptAt] == null: attempts immediately.
  /// - Otherwise, checks if the elapsed duration since [lastAttemptAt] is >= backoff duration.
  static bool shouldAttempt({
    required int retryCount,
    required DateTime? lastAttemptAt,
    bool isManual = false,
    DateTime? now,
  }) {
    if (isManual) {
      return true;
    }
    if (retryCount <= 0 || lastAttemptAt == null) {
      return true;
    }

    final current = now ?? DateTime.now();
    final elapsed = current.difference(lastAttemptAt);
    return elapsed >= getBackoffDuration(retryCount);
  }

  /// Determines whether an error indicates a terminal state where the term/class
  /// is locked or published, preventing further modifications.
  ///
  /// Matches PostgreSQL RLS and RPC error messages from the backend schema:
  /// e.g. "Cannot submit scores: this class term is already published.",
  /// "violates row-level security policy", or statuses like "published", "locked", "closed".
  static bool isTermLockedError(dynamic error) {
    if (error == null) return false;
    final msg = error.toString().toLowerCase();

    return msg.contains('published') ||
        msg.contains('locked') ||
        msg.contains('closed') ||
        msg.contains('finalized') ||
        msg.contains('violates row-level security policy') ||
        msg.contains('row-level security');
  }

  /// Formatted user-facing explanation for records rejected due to a locked term.
  static String getTerminalLockedMessage(String itemDescription) {
    return 'This term was published before your device could sync — '
        'contact the school office if this $itemDescription needs correcting.';
  }
}

