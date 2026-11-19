class GradeResult {
  final String grade;
  final String remark;
  final String remarkArabic;

  const GradeResult({
    required this.grade,
    required this.remark,
    required this.remarkArabic,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is GradeResult &&
          runtimeType == other.runtimeType &&
          grade == other.grade &&
          remark == other.remark &&
          remarkArabic == other.remarkArabic;

  @override
  int get hashCode => grade.hashCode ^ remark.hashCode ^ remarkArabic.hashCode;
}

class ScoreGradeEvaluator {
  static const double maxCa1 = 20.0;
  static const double maxCa2 = 20.0;
  static const double maxExam = 60.0;
  static const double maxTotal = 100.0;

  /// Clamps CA score to [0.0, 20.0]. Returns null if input is null.
  static double? clampCa(double? value) {
    if (value == null) return null;
    if (value.isNaN || value.isInfinite) return null;
    if (value < 0.0) return 0.0;
    if (value > maxCa1) return maxCa1;
    return (value * 10).round() / 10;
  }

  /// Clamps Exam score to [0.0, 60.0]. Returns null if input is null.
  static double? clampExam(double? value) {
    if (value == null) return null;
    if (value.isNaN || value.isInfinite) return null;
    if (value < 0.0) return 0.0;
    if (value > maxExam) return maxExam;
    return (value * 10).round() / 10;
  }

  /// Parses and validates a raw string input for CA (0–20).
  /// Returns clamped value or null if empty/invalid.
  static double? parseAndValidateCa(String input) {
    final trimmed = input.trim();
    if (trimmed.isEmpty) return null;
    final parsed = double.tryParse(trimmed);
    return clampCa(parsed);
  }

  /// Parses and validates a raw string input for Exam (0–60).
  /// Returns clamped value or null if empty/invalid.
  static double? parseAndValidateExam(String input) {
    final trimmed = input.trim();
    if (trimmed.isEmpty) return null;
    final parsed = double.tryParse(trimmed);
    return clampExam(parsed);
  }

  /// Computes the sum of ca1, ca2, and exam.
  /// Returns null if all three components are null.
  static double? computeTotal(double? ca1, double? ca2, double? exam) {
    if (ca1 == null && ca2 == null && exam == null) return null;
    final sum = (ca1 ?? 0.0) + (ca2 ?? 0.0) + (exam ?? 0.0);
    return (sum * 10).round() / 10;
  }

  /// Evaluates letter grade and remark strictly per locked PROJECT_CONTEXT.md §2:
  /// 70–100%: A (EXCELLENT / ممتاز)
  /// 60–69%:  B (V.GOOD / جيد جداً)
  /// 50–59%:  C (GOOD / جيد)
  /// 45–49%:  D (FAIR / مقبول)
  /// 40–44%:  E (POOR / ضعيف)
  /// 0–39%:   F (POOR / راسب)
  static String? remarkForGrade(String? grade) {
    switch (grade) {
      case 'A':
        return 'EXCELLENT';
      case 'B':
        return 'V.GOOD';
      case 'C':
        return 'GOOD';
      case 'D':
        return 'FAIR';
      case 'E':
      case 'F':
        return 'POOR';
      default:
        return null;
    }
  }

  static GradeResult? evaluateGrade(double? total) {
    if (total == null) return null;
    final score = (total * 10).round() / 10;

    if (score >= 70.0) {
      return const GradeResult(
        grade: 'A',
        remark: 'EXCELLENT',
        remarkArabic: 'ممتاز',
      );
    }
    if (score >= 60.0) {
      return const GradeResult(
        grade: 'B',
        remark: 'V.GOOD',
        remarkArabic: 'جيد جداً',
      );
    }
    if (score >= 50.0) {
      return const GradeResult(
        grade: 'C',
        remark: 'GOOD',
        remarkArabic: 'جيد',
      );
    }
    if (score >= 45.0) {
      return const GradeResult(
        grade: 'D',
        remark: 'FAIR',
        remarkArabic: 'مقبول',
      );
    }
    if (score >= 40.0) {
      return const GradeResult(
        grade: 'E',
        remark: 'POOR',
        remarkArabic: 'ضعيف',
      );
    }
    return const GradeResult(
      grade: 'F',
      remark: 'POOR',
      remarkArabic: 'راسب',
    );
  }

  /// Checks if a student has complete scores for submission (CA1, CA2, Exam all non-null).
  static bool isComplete(double? ca1, double? ca2, double? exam) {
    return ca1 != null && ca2 != null && exam != null;
  }
}

