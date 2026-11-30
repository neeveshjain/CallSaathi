import {OnboardingStep, PermissionKind} from '../../api/types';

/**
 * The order of setup (UX_SPEC stages 2 to 4). The SIM picker appears only
 * on dual-SIM phones. The test call cannot be skipped: there is no path
 * from forwarding to the rules that does not pass through it (US-ONB-9).
 */
export function stepsFor(simCount: number): OnboardingStep[] {
  const steps: OnboardingStep[] = [
    'promise',
    'verify',
    'language',
    'consent',
    'perm_microphone',
    'perm_screening',
    'perm_contacts',
    'perm_notifications',
  ];
  if (simCount > 1) {
    steps.push('sim');
  }
  steps.push('forwarding', 'test', 'teach', 'name', 'demo', 'done');
  return steps;
}

export const permissionOrder: PermissionKind[] = [
  'microphone',
  'screening',
  'contacts',
  'notifications',
];

export function permissionOf(step: OnboardingStep): PermissionKind | null {
  return step.startsWith('perm_')
    ? (step.slice('perm_'.length) as PermissionKind)
    : null;
}

/** Steps with no way back: nothing before them can be usefully redone. */
const noBack: OnboardingStep[] = ['promise', 'language', 'test', 'done'];

/**
 * Steps that must be done: the promise, the user's number and language,
 * consent to what the agent does, and the last screen. Every other step
 * waits on something the user may not have to hand (a second phone, a
 * quiet room, a carrier code that works), so it can be passed by (D-104).
 */
const noSkip: OnboardingStep[] = [
  'promise',
  'verify',
  'language',
  'consent',
  'done',
];

export function canSkip(step: OnboardingStep): boolean {
  return !noSkip.includes(step);
}

export function canGoBack(step: OnboardingStep): boolean {
  return !noBack.includes(step);
}
