import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Network status enum.
enum NetworkStatus {
  online,
  offline;

  bool get isOnline => this == NetworkStatus.online;
  bool get isOffline => this == NetworkStatus.offline;
}

/// Provider allowing injection/mocking of Connectivity instance.
final connectivityInstanceProvider = Provider<Connectivity>((ref) {
  return Connectivity();
});

/// StateNotifier that listens to network connectivity changes in real-time.
class ConnectivityNotifier extends StateNotifier<NetworkStatus> {
  ConnectivityNotifier({required Connectivity connectivity})
      : _connectivity = connectivity,
        super(NetworkStatus.online) {
    _init();
  }

  final Connectivity _connectivity;
  StreamSubscription<List<ConnectivityResult>>? _subscription;

  Future<void> _init() async {
    try {
      final results = await _connectivity.checkConnectivity();
      _handleConnectivityResults(results);
    } catch (_) {
      state = NetworkStatus.offline;
    }

    _subscription = _connectivity.onConnectivityChanged.listen(_handleConnectivityResults);
  }

  void _handleConnectivityResults(List<ConnectivityResult> results) {
    final isConnected = results.any((r) => r != ConnectivityResult.none);
    state = isConnected ? NetworkStatus.online : NetworkStatus.offline;
  }

  /// Manually update state (useful for tests or mock triggers).
  void setStatus(NetworkStatus status) {
    state = status;
  }

  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose();
  }
}

/// Provider for the real-time network connectivity status.
final connectivityProvider =
    StateNotifierProvider<ConnectivityNotifier, NetworkStatus>((ref) {
  final connectivity = ref.watch(connectivityInstanceProvider);
  return ConnectivityNotifier(connectivity: connectivity);
});

