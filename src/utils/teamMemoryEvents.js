import { isHandoffEvent } from './rotationHandoff.js';
import { isCompetitionVersionEvent } from './competitionVersion.js';
import { isMemberManualEvent } from './memberManual.js';

// Private team operations reuse restricted projections, but must never be
// rendered as calendar events, attendance obligations, or public material.
export const isTeamMemoryEvent=event=>isHandoffEvent(event)||isCompetitionVersionEvent(event)||isMemberManualEvent(event);
