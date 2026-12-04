enum UserRole {
  admin('ADMIN', 'Admin'),
  coordinator('COORDINATOR', 'Coordinator'),
  stateLeader('STATE_LEADER', 'State Leader'),
  zoneLeader('ZONE_LEADER', 'Zone Leader');

  final String value;
  final String label;
  const UserRole(this.value, this.label);

  static UserRole fromString(String? val) {
    switch (val?.toUpperCase()) {
      case 'ADMIN':
        return UserRole.admin;
      case 'STATE_LEADER':
        return UserRole.stateLeader;
      case 'ZONE_LEADER':
        return UserRole.zoneLeader;
      case 'COORDINATOR':
      default:
        return UserRole.coordinator;
    }
  }
}

class AppUser {
  final String id;
  final String username;
  final String name;
  final String? email;
  final String? phoneNumber;
  final UserRole role;
  final bool isActive;
  final String? state;
  final String? zone;
  final String? district;
  final String? part;
  final String? image;
  final String? stateId;
  final String? zoneId;
  final String? districtId;
  final String? parentZonalLeaderId;
  final String? displayState;
  final String? displayZone;
  final String? displayDistrict;
  final int teamCount;
  final int activeMeetingsCount;
  final int reportsCount;
  final DateTime? createdAt;

  AppUser({
    required this.id,
    required this.username,
    required this.name,
    this.email,
    this.phoneNumber,
    required this.role,
    this.isActive = true,
    this.state,
    this.zone,
    this.district,
    this.part,
    this.image,
    this.stateId,
    this.zoneId,
    this.districtId,
    this.parentZonalLeaderId,
    this.displayState,
    this.displayZone,
    this.displayDistrict,
    this.teamCount = 0,
    this.activeMeetingsCount = 0,
    this.reportsCount = 0,
    this.createdAt,
  });

  factory AppUser.fromJson(Map<String, dynamic> json) {
    final count = json['_count'] as Map<String, dynamic>?;
    final stateRef = json['stateRef'] as Map<String, dynamic>?;
    final zoneRef = json['zoneRef'] as Map<String, dynamic>?;
    final districtRef = json['districtRef'] as Map<String, dynamic>?;

    return AppUser(
      id: json['id']?.toString() ?? '',
      username: json['username']?.toString() ?? '',
      name: json['name']?.toString() ?? json['username']?.toString() ?? 'User',
      email: json['email']?.toString(),
      phoneNumber: json['phoneNumber']?.toString(),
      role: UserRole.fromString(json['role']?.toString()),
      isActive: json['isActive'] ?? true,
      state: json['state']?.toString() ?? stateRef?['name']?.toString(),
      zone: json['zone']?.toString() ?? zoneRef?['name']?.toString(),
      district: json['district']?.toString() ?? districtRef?['name']?.toString(),
      part: json['part']?.toString(),
      image: json['image']?.toString(),
      stateId: json['stateId']?.toString(),
      zoneId: json['zoneId']?.toString(),
      districtId: json['districtId']?.toString(),
      parentZonalLeaderId: json['parentZonalLeaderId']?.toString(),
      displayState: json['displayState']?.toString() ??
          stateRef?['name']?.toString() ??
          json['state']?.toString(),
      displayZone: json['displayZone']?.toString() ??
          zoneRef?['name']?.toString() ??
          json['zone']?.toString(),
      displayDistrict: json['displayDistrict']?.toString() ??
          districtRef?['name']?.toString() ??
          json['district']?.toString(),
      teamCount: (json['teamCount'] as num?)?.toInt() ??
          (count?['subordinateCoordinators'] as num?)?.toInt() ??
          0,
      activeMeetingsCount: (json['activeMeetingsCount'] as num?)?.toInt() ?? 0,
      reportsCount: (json['reportsCount'] as num?)?.toInt() ??
          (count?['meetingReports'] as num?)?.toInt() ??
          0,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

