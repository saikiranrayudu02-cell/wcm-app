# WCM Form Field Parity Report

Verified reviewer visibility across `src/components/meeting-review-modal.tsx` and `src/components/form-tracking-modal.tsx` against `prisma/schema.prisma`:

- **VerificationSheet:** `convenerName`, `churchMinistryName`, `stateDistrictCity`, `contactNumber`, `meetingDates`, `numberOfDays`, `expectedAttendance`, `meetingSession`, `travelMode` + conditional `travelOtherDetails`, `stayLocation`, `arrangedByName`/`arrangedByPhone`/`arrangedByNotes`, `yearsOfMinistry`, `churchMembers`, `workersLeaders`, `knowAboutWcm`, `readWcmBooks` (`Yes`/`No`), `attendedProphetMeeting` (`Yes`/`No`), `meetingHallStage`, `soundSystem`, `accommodationTeam`, `volunteerSupport`, and `media` images.
- **AttendanceRecord:** `date`, `location`, `fieldExecuter`, `coordinator`, `membersAttended` (zero-safe), `pastorsAttended` (zero-safe), `remarks`.
- **AfterMeetingReport:** `overallMeetingOutcome`, `congregationResponse`, `continueFellowship`, `followingWcmMembersCount` (zero-safe), `localChurchInfluence`, `networkOfPastors`, `futureOpportunities` chips, `strengthsObserved`, `challengesObserved`, `opportunityForWcm`, `coordinatorName`, `designation`, `signature`, `submissionDate`, and `media` images/videos.
