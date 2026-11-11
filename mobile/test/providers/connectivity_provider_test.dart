import 'dart:async';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_test/flutter_test.dart';

class FakeConnectivity implements Connectivity {
  FakeConnectivity({List<ConnectivityResult> initial = const [ConnectivityResult.wifi]})
      : _initial = initial;

  final List<ConnectivityResult> _initial;
  final StreamController<List<ConnectivityResult>> _controller =
      StreamController<List<ConnectivityResult>>.broadcast();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => _initial;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _controller.stream;

  void emit(List<ConnectivityResult> results) {
    _controller.add(results);
  }

  void close() {
    _controller.close();
  }
}

void main() {
  group('ConnectivityNotifier Tests', () {
    test('initializes with online status when wifi or mobile connected', () async {
      final fakeConnectivity = FakeConnectivity(initial: [ConnectivityResult.wifi]);
      final notifier = ConnectivityNotifier(connectivity: fakeConnectivity);

      // Allow microtask to process _init
      await Future<void>.delayed(Duration.zero);

      expect(notifier.state, equals(NetworkStatus.online));
      expect(notifier.state.isOnline, isTrue);
      expect(notifier.state.isOffline, isFalse);

      fakeConnectivity.close();
      notifier.dispose();
    });

    test('initializes with offline status when ConnectivityResult.none', () async {
      final fakeConnectivity = FakeConnectivity(initial: [ConnectivityResult.none]);
      final notifier = ConnectivityNotifier(connectivity: fakeConnectivity);

      await Future<void>.delayed(Duration.zero);

      expect(notifier.state, equals(NetworkStatus.offline));
      expect(notifier.state.isOffline, isTrue);

      fakeConnectivity.close();
      notifier.dispose();
    });

    test('updates status in real-time when stream emits disconnect', () async {
      final fakeConnectivity = FakeConnectivity(initial: [ConnectivityResult.wifi]);
      final notifier = ConnectivityNotifier(connectivity: fakeConnectivity);
      await Future<void>.delayed(Duration.zero);
      expect(notifier.state, equals(NetworkStatus.online));

      // Simulate connection loss
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future<void>.delayed(Duration.zero);
      expect(notifier.state, equals(NetworkStatus.offline));

      // Simulate connection restoration
      fakeConnectivity.emit([ConnectivityResult.mobile]);
      await Future<void>.delayed(Duration.zero);
      expect(notifier.state, equals(NetworkStatus.online));

      fakeConnectivity.close();
      notifier.dispose();
    });
  });
}

