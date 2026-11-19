import 'package:flutter_test/flutter_test.dart';
import 'package:almuminun_mobile/features/scores/utils/score_grade_evaluator.dart';

void main() {
  group('ScoreGradeEvaluator Bounds Validation Tests', () {
    test('clampCa enforces [0.0, 20.0] bounds strictly', () {
      expect(ScoreGradeEvaluator.clampCa(null), isNull);
      expect(ScoreGradeEvaluator.clampCa(-5.0), 0.0);
      expect(ScoreGradeEvaluator.clampCa(0.0), 0.0);
      expect(ScoreGradeEvaluator.clampCa(14.5), 14.5);
      expect(ScoreGradeEvaluator.clampCa(20.0), 20.0);
      expect(ScoreGradeEvaluator.clampCa(20.5), 20.0);
      expect(ScoreGradeEvaluator.clampCa(100.0), 20.0);
    });

    test('clampExam enforces [0.0, 60.0] bounds strictly', () {
      expect(ScoreGradeEvaluator.clampExam(null), isNull);
      expect(ScoreGradeEvaluator.clampExam(-1.0), 0.0);
      expect(ScoreGradeEvaluator.clampExam(0.0), 0.0);
      expect(ScoreGradeEvaluator.clampExam(45.5), 45.5);
      expect(ScoreGradeEvaluator.clampExam(60.0), 60.0);
      expect(ScoreGradeEvaluator.clampExam(61.0), 60.0);
      expect(ScoreGradeEvaluator.clampExam(120.0), 60.0);
    });

    test('parseAndValidateCa parses and clamps text inputs', () {
      expect(ScoreGradeEvaluator.parseAndValidateCa(''), isNull);
      expect(ScoreGradeEvaluator.parseAndValidateCa('   '), isNull);
      expect(ScoreGradeEvaluator.parseAndValidateCa('invalid'), isNull);
      expect(ScoreGradeEvaluator.parseAndValidateCa('18'), 18.0);
      expect(ScoreGradeEvaluator.parseAndValidateCa('19.5'), 19.5);
      expect(ScoreGradeEvaluator.parseAndValidateCa('-3'), 0.0);
      expect(ScoreGradeEvaluator.parseAndValidateCa('25'), 20.0);
    });

    test('parseAndValidateExam parses and clamps text inputs', () {
      expect(ScoreGradeEvaluator.parseAndValidateExam(''), isNull);
      expect(ScoreGradeEvaluator.parseAndValidateExam('not_a_num'), isNull);
      expect(ScoreGradeEvaluator.parseAndValidateExam('54.5'), 54.5);
      expect(ScoreGradeEvaluator.parseAndValidateExam('-10'), 0.0);
      expect(ScoreGradeEvaluator.parseAndValidateExam('75'), 60.0);
    });
  });

  group('ScoreGradeEvaluator Total Computation Tests', () {
    test('computeTotal returns null when all three inputs are null', () {
      expect(ScoreGradeEvaluator.computeTotal(null, null, null), isNull);
    });

    test('computeTotal computes live partial and complete sums accurately', () {
      expect(ScoreGradeEvaluator.computeTotal(15.0, null, null), 15.0);
      expect(ScoreGradeEvaluator.computeTotal(15.0, 18.0, null), 33.0);
      expect(ScoreGradeEvaluator.computeTotal(15.0, 18.0, 52.0), 85.0);
      expect(ScoreGradeEvaluator.computeTotal(20.0, 20.0, 60.0), 100.0);
      expect(ScoreGradeEvaluator.computeTotal(0.0, 0.0, 0.0), 0.0);
    });
  });

  group('ScoreGradeEvaluator Nigerian Standard Grading Scale Tests', () {
    test('evaluates Grade A (70.0 - 100.0) -> EXCELLENT / ممتاز', () {
      final res100 = ScoreGradeEvaluator.evaluateGrade(100.0);
      expect(res100?.grade, 'A');
      expect(res100?.remark, 'EXCELLENT');
      expect(res100?.remarkArabic, 'ممتاز');

      final res70 = ScoreGradeEvaluator.evaluateGrade(70.0);
      expect(res70?.grade, 'A');
      expect(res70?.remark, 'EXCELLENT');
    });

    test('evaluates Grade B (60.0 - 69.9) -> V.GOOD / جيد جداً', () {
      final res69 = ScoreGradeEvaluator.evaluateGrade(69.9);
      expect(res69?.grade, 'B');
      expect(res69?.remark, 'V.GOOD');
      expect(res69?.remarkArabic, 'جيد جداً');

      final res60 = ScoreGradeEvaluator.evaluateGrade(60.0);
      expect(res60?.grade, 'B');
    });

    test('evaluates Grade C (50.0 - 59.9) -> GOOD / جيد', () {
      final res59 = ScoreGradeEvaluator.evaluateGrade(59.9);
      expect(res59?.grade, 'C');
      expect(res59?.remark, 'GOOD');
      expect(res59?.remarkArabic, 'جيد');

      final res50 = ScoreGradeEvaluator.evaluateGrade(50.0);
      expect(res50?.grade, 'C');
    });

    test('evaluates Grade D (45.0 - 49.9) -> FAIR / مقبول', () {
      final res49 = ScoreGradeEvaluator.evaluateGrade(49.9);
      expect(res49?.grade, 'D');
      expect(res49?.remark, 'FAIR');
      expect(res49?.remarkArabic, 'مقبول');

      final res45 = ScoreGradeEvaluator.evaluateGrade(45.0);
      expect(res45?.grade, 'D');
    });

    test('evaluates Grade E (40.0 - 44.9) -> POOR / ضعيف', () {
      final res44 = ScoreGradeEvaluator.evaluateGrade(44.9);
      expect(res44?.grade, 'E');
      expect(res44?.remark, 'POOR');
      expect(res44?.remarkArabic, 'ضعيف');

      final res40 = ScoreGradeEvaluator.evaluateGrade(40.0);
      expect(res40?.grade, 'E');
    });

    test('evaluates Grade F (0.0 - 39.9) -> POOR / راسب', () {
      final res39 = ScoreGradeEvaluator.evaluateGrade(39.9);
      expect(res39?.grade, 'F');
      expect(res39?.remark, 'POOR');
      expect(res39?.remarkArabic, 'راسب');

      final res0 = ScoreGradeEvaluator.evaluateGrade(0.0);
      expect(res0?.grade, 'F');
    });

    test('remarkForGrade maps A-F tiers to the 5 standard remarks', () {
      expect(ScoreGradeEvaluator.remarkForGrade('A'), 'EXCELLENT');
      expect(ScoreGradeEvaluator.remarkForGrade('B'), 'V.GOOD');
      expect(ScoreGradeEvaluator.remarkForGrade('C'), 'GOOD');
      expect(ScoreGradeEvaluator.remarkForGrade('D'), 'FAIR');
      expect(ScoreGradeEvaluator.remarkForGrade('E'), 'POOR');
      expect(ScoreGradeEvaluator.remarkForGrade('F'), 'POOR');
      expect(ScoreGradeEvaluator.remarkForGrade(null), isNull);
    });

    test('isComplete requires all three components non-null', () {
      expect(ScoreGradeEvaluator.isComplete(null, null, null), isFalse);
      expect(ScoreGradeEvaluator.isComplete(20.0, null, null), isFalse);
      expect(ScoreGradeEvaluator.isComplete(20.0, 20.0, null), isFalse);
      expect(ScoreGradeEvaluator.isComplete(20.0, 20.0, 50.0), isTrue);
    });
  });
}

