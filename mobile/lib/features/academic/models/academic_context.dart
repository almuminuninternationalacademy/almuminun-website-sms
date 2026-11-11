import 'package:hive/hive.dart';

part 'academic_context.g.dart';

@HiveType(typeId: 0)
class ActiveAcademicContext extends HiveObject {
  @HiveField(0)
  final String sessionId;

  @HiveField(1)
  final String sessionLabel;

  @HiveField(2)
  final String termId;

  @HiveField(3)
  final String termName;

  @HiveField(4)
  final String? startsOn;

  @HiveField(5)
  final String? endsOn;

  ActiveAcademicContext({
    required this.sessionId,
    required this.sessionLabel,
    required this.termId,
    required this.termName,
    this.startsOn,
    this.endsOn,
  });

  Map<String, dynamic> toJson() => {
    'session_id': sessionId,
    'session_label': sessionLabel,
    'term_id': termId,
    'term_name': termName,
    'starts_on': startsOn,
    'ends_on': endsOn,
  };

  factory ActiveAcademicContext.fromJson(Map<String, dynamic> json) {
    return ActiveAcademicContext(
      sessionId: json['session_id'] as String,
      sessionLabel: json['session_label'] as String,
      termId: json['term_id'] as String,
      termName: json['term_name'] as String,
      startsOn: json['starts_on'] as String?,
      endsOn: json['ends_on'] as String?,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ActiveAcademicContext &&
          runtimeType == other.runtimeType &&
          sessionId == other.sessionId &&
          termId == other.termId &&
          termName == other.termName;

  @override
  int get hashCode => sessionId.hashCode ^ termId.hashCode ^ termName.hashCode;
}

