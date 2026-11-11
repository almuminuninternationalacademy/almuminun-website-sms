/// Represents the teacher's profile row from Supabase `profiles` table.
class UserProfile {
  const UserProfile({
    required this.id,
    required this.fullName,
    required this.role,
    this.email,
    this.jobTitle,
    this.sectionScope,
    this.phone,
    this.createdAt,
  });

  final String id;
  final String fullName;
  final String role; // 'teacher' | 'admin' | 'parent'
  final String? email;
  final String? jobTitle;
  final String? sectionScope; // 'primary' | 'secondary' | null
  final String? phone;
  final DateTime? createdAt;

  bool get isTeacher => role == 'teacher';
  bool get isAdmin => role == 'admin';

  factory UserProfile.fromJson(Map<String, dynamic> json, {String? email}) {
    return UserProfile(
      id: json['id'] as String,
      fullName: json['full_name'] as String? ?? 'Staff Member',
      role: json['role'] as String? ?? 'teacher',
      email: email,
      jobTitle: json['job_title'] as String?,
      sectionScope: json['section_scope'] as String?,
      phone: json['phone'] as String?,
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'] as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'full_name': fullName,
      'role': role,
      'email': email,
      'job_title': jobTitle,
      'section_scope': sectionScope,
      'phone': phone,
      'created_at': createdAt?.toIso8601String(),
    };
  }

  UserProfile copyWith({
    String? id,
    String? fullName,
    String? role,
    String? email,
    String? jobTitle,
    String? sectionScope,
    String? phone,
    DateTime? createdAt,
  }) {
    return UserProfile(
      id: id ?? this.id,
      fullName: fullName ?? this.fullName,
      role: role ?? this.role,
      email: email ?? this.email,
      jobTitle: jobTitle ?? this.jobTitle,
      sectionScope: sectionScope ?? this.sectionScope,
      phone: phone ?? this.phone,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}

