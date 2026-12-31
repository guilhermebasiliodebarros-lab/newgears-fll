import { runWorkspaceMenuTests } from './workspaceMenu.test.js';
import { runMemberManualTests } from './memberManual.test.js';
import {runTaskDependencyTests} from './taskDependencies.test.js';
import { runCompetitionVersionTests } from './competitionVersion.test.js';
import { runRotationHandoffTests } from './rotationHandoff.test.js';
import {runGuardianCapabilityTests} from './guardianCapability.test.js';
import { runGuardianPortalTests } from './guardianPortal.test.js';
import './teamInventory.test.js';
import {runQuickClosingTests} from './quickClosing.test.js';
import { runRubricRadarTests } from './rubricRadar.test.js';
import { runEngineeringDecisionsTests, runEngineeringDecisionPersistenceTests } from './engineeringDecisions.test.js';
import { runWeeklyCoachSummaryTests } from './weeklyCoachSummary.test.js';
import { runAccountPasswordTests } from './accountPassword.test.js';
import { runUsernameActivationTests } from './usernameActivation.test.js';
import { runVisualThemeTests } from './visualTheme.test.js';
import { runGmailGatewayTests } from './gmailGateway.test.js';
import { runSecureCoachXpTests } from './secureCoachXp.test.js';
import { runProjectSummaryTests } from './projectSummary.test.js';
import { runWorkspaceBriefingTests } from './workspaceBriefing.test.js';
import { runTrainingSessionTests } from './trainingSession.test.js';
import { runExitPracticeTests } from './exitPractice.test.js';
import { runCompetitionTests } from './competition.test.js';
import { runGiroCompanionTests } from './giroCompanion.test.js';
import { runGiroTransportTests } from './giroTransport.test.js';
import { runLearningFeaturesTests } from './learningFeatures.test.js';
import { runCoachingTests } from './coaching.test.js';
import { runAppStructureTests } from './appStructure.test.js';
import { runSchoolReportTests } from './schoolReport.test.js';
import { runPublicShowcaseTests } from './publicShowcase.test.js';
import { runWeeklyReportsTests } from './weeklyReports.test.js';
import { runTeamProcessesTests } from './teamProcesses.test.js';
import { runSeasonManagementTests } from './seasonManagement.test.js';
import { runMailTestTests } from './mailTest.test.js';
import { runOperationsTests } from './operations.test.js';
import { runFinalSprintEvaluationsTests } from './finalSprintEvaluations.test.js';
import { runGearShopTests } from './gearShop.test.js';
import { runGearEvolutionTests } from './gearEvolution.test.js';
import { runFormDraftTests } from './formDrafts.test.js';
import { runGearCheckInTests } from './gearCheckIn.test.js';
import { runGiroSpeechTests } from './giroSpeech.test.js';
import { runGearStudioTests } from './gearStudio.test.js';
import { runGearWorkshopTests } from './gearWorkshop.test.js';
import { runGiroAITests } from './giroAI.test.js';
import { runGiroKnowledgeTests } from './giroKnowledge.test.js';
import { runGiroNvidiaTests } from './giroNvidia.test.js';
import { runGiroPublicAccessTests } from './giroPublicAccess.test.js';
import { runGiroImprovementsTests } from './giroImprovements.test.js';
import { runGearTechnicianTests } from './gearTechnician.test.js';
import { runGearRefundsTests } from './gearRefunds.test.js';
import { runGearGrantsTests } from './gearGrants.test.js';
import { runTaskGearRewardsTests } from './taskGearRewards.test.js';
import { runRobotTrajectoryTests } from './robotTrajectory.test.js';
import { runTrajectoryAdvancedTests } from './trajectoryAdvanced.test.js';
import { runWorkspaceReliabilityTests } from './workspaceReliability.test.js';
import { runEvaluationReliabilityTests } from './evaluationReliability.test.js';
import { runShopExperienceTests } from './shopExperience.test.js';
import { runClientDiagnosticsTests } from './clientDiagnostics.test.js';
import { runGearAccessoriesTests } from './gearAccessories.test.js';
import { runAuditCorrectionsTests } from './auditCorrections.test.js';
import { runStudentAccessTests } from './studentAccess.test.js';
import { runWorkflowImprovementsTests } from './workflowImprovements.test.js';
import { runWorkloadAndConflictsTests } from './workloadAndConflicts.test.js';

import { runTeamSkillsTests } from './teamSkills.test.js';

import { runSeasonRhythmTests } from './seasonRhythm.test.js';

import {runSelectionCenterTests} from "./selectionCenter.test.js";

const suites = [
  { name: "workspaceMenu", run: runWorkspaceMenuTests },
  { name: "selectionCenter", run: runSelectionCenterTests },
  { name: 'memberManual', run: runMemberManualTests },
  { name: 'taskDependencies', run: runTaskDependencyTests },
  { name: 'competitionVersionFreeze', run: runCompetitionVersionTests },
  { name: 'rotationHandoff', run: runRotationHandoffTests },
  { name: 'guardianCapability', run: runGuardianCapabilityTests },
  {name:'guardianPortal',run:runGuardianPortalTests},
  { name: 'rubricRadar', run: runRubricRadarTests },
  { name: 'engineeringDecisions', run: runEngineeringDecisionsTests },
  { name: 'engineeringDecisionPersistence', run: runEngineeringDecisionPersistenceTests },
  { name: 'weeklyCoachSummary', run: runWeeklyCoachSummaryTests },
  { name: 'usernameActivation', run: runUsernameActivationTests },
  { name: 'accountPassword', run: runAccountPasswordTests },
  { name: 'seasonRhythm', run: runSeasonRhythmTests },
  { name: 'teamSkills', run: runTeamSkillsTests },
  { name: 'gmailGateway', run: runGmailGatewayTests },
  { name: 'secureCoachXp', run: runSecureCoachXpTests },
  { name: 'competition', run: runCompetitionTests },
  { name: 'trainingSession', run: runTrainingSessionTests },
  { name: 'quickClosing', run: runQuickClosingTests },
  { name: 'visualTheme', run: runVisualThemeTests },
  { name: 'exitPractice', run: runExitPracticeTests },
  { name: 'workloadAndConflicts', run: runWorkloadAndConflictsTests },
  { name: 'workflowImprovements', run: runWorkflowImprovementsTests },
  { name: 'studentAccess', run: runStudentAccessTests },
  { name: 'learningFeatures', run: runLearningFeaturesTests },
  { name: 'coaching', run: runCoachingTests },
  { name: 'giroCompanion', run: runGiroCompanionTests },
  { name: 'giroTransport', run: runGiroTransportTests },
  { name: 'workspaceBriefing', run: runWorkspaceBriefingTests },
  { name: 'projectSummary', run: runProjectSummaryTests },
  { name: 'appStructure', run: runAppStructureTests },
  { name: 'schoolReport', run: runSchoolReportTests },
  { name: 'publicShowcase', run: runPublicShowcaseTests },
  { name: 'weeklyReports', run: runWeeklyReportsTests },
  { name: 'teamProcesses', run: runTeamProcessesTests },
  { name: 'seasonManagement', run: runSeasonManagementTests },
  { name: 'mailTest', run: runMailTestTests },
  { name: 'operations', run: runOperationsTests },
  { name: 'finalSprintEvaluations', run: runFinalSprintEvaluationsTests },
  { name: 'gearShop', run: runGearShopTests },
  { name: 'gearEvolution', run: runGearEvolutionTests },
  { name: 'formDrafts', run: runFormDraftTests },
  { name: 'gearCheckIn', run: runGearCheckInTests },
  { name: 'giroSpeech', run: runGiroSpeechTests },
  { name: 'gearStudio', run: runGearStudioTests },
  { name: 'gearWorkshop', run: runGearWorkshopTests },
  { name: 'giroAI', run: runGiroAITests },
  { name: 'giroKnowledge', run: runGiroKnowledgeTests },
  { name: 'giroNvidia', run: runGiroNvidiaTests },
  { name: 'giroPublicAccess', run: runGiroPublicAccessTests },
  { name: 'giroImprovements', run: runGiroImprovementsTests },
  { name: 'gearTechnician', run: runGearTechnicianTests },
  { name: 'gearRefunds', run: runGearRefundsTests },
  { name: 'gearGrants', run: runGearGrantsTests },
  { name: 'taskGearRewards', run: runTaskGearRewardsTests },
  { name: 'robotTrajectory', run: runRobotTrajectoryTests },
  { name: 'trajectoryAdvanced', run: runTrajectoryAdvancedTests },
  { name: 'workspaceReliability', run: runWorkspaceReliabilityTests },
  { name: 'evaluationReliability', run: runEvaluationReliabilityTests },
  { name: 'shopExperience', run: runShopExperienceTests },
  { name: 'clientDiagnostics', run: runClientDiagnosticsTests },
  { name: 'gearAccessories', run: runGearAccessoriesTests },
  { name: 'auditCorrections', run: runAuditCorrectionsTests }
];

let failures = 0;

for (const suite of suites) {
  try {
    await suite.run();
    console.log(`ok - ${suite.name}`);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${suite.name}`);
    console.error(error);
  }
}

if (failures > 0) {
  console.error(`\n${failures} suite(s) falharam.`);
  process.exitCode = 1;
} else {
  console.log(`\n${suites.length} suite(s) ok.`);
}
