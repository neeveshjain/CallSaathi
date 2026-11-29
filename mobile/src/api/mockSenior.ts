import {SeniorData, SeniorPrompt} from './types';

const sample: number = require('../../assets/mock/sample.wav');

export type SeniorScenario =
  | 'senior'
  | 'seniorBroken'
  | 'seniorEmpty'
  | 'seniorConsent'
  | 'seniorScam'
  | 'seniorAnnounce'
  | 'seniorNoticeChange'
  | 'seniorNoticeReminder'
  | 'seniorNoticeReport'
  | 'seniorNoticeLeft';

export const seniorScenarios: SeniorScenario[] = [
  'senior',
  'seniorBroken',
  'seniorEmpty',
  'seniorConsent',
  'seniorScam',
  'seniorAnnounce',
  'seniorNoticeChange',
  'seniorNoticeReminder',
  'seniorNoticeReport',
  'seniorNoticeLeft',
];

// Prompt wording follows DESIGN_SPEC P-46 and P-50 to P-52, with the
// guardian's name in place of "he" and "him". The consent and 90-day
// reminder also say that a guardian can listen to a stopped scam call
// (specs/DECISIONS.md D-07), so what the senior agrees to is what happens.
const prompts: Partial<Record<SeniorScenario, SeniorPrompt>> = {
  seniorConsent: {
    kind: 'consent',
    id: 'sp-consent',
    title: 'Your son Rohan wants to help protect your phone from scam calls.',
    body: 'Rohan will be told when a scam call is stopped, and can listen to that call. Rohan will not hear your other calls.',
  },
  seniorScam: {
    kind: 'scam',
    id: 'sp-scam',
    text: 'A caller pretending to be the police was stopped.',
    reassurance: 'You need not do anything.\nRohan has been told.',
    guardian: {name: 'Rohan', number: '+919876512345'},
    audio: sample,
  },
  seniorAnnounce: {
    kind: 'announce',
    id: 'sp-announce',
    text: 'Someone from Dr Mehta’s clinic is calling about your appointment.',
    always: 'Always let this clinic through',
  },
  seniorNoticeChange: {
    kind: 'notice',
    id: 'sp-n1',
    icon: 'person',
    title: 'Rohan added Dr Mehta to your important contacts.',
    body: 'Their calls will ring your phone.',
    primary: {key: 'ok', label: 'All right'},
    secondary: {key: 'undo', label: 'Undo this'},
  },
  seniorNoticeReminder: {
    kind: 'notice',
    id: 'sp-n2',
    icon: 'shield',
    title: 'Rohan can see when a scam call is stopped.',
    body: 'Rohan can listen to a stopped scam call. Rohan cannot hear your other calls or see who rang.',
    primary: {key: 'ok', label: 'All right'},
    secondary: {key: 'stop_sharing', label: 'Stop sharing with Rohan'},
  },
  seniorNoticeReport: {
    kind: 'notice',
    id: 'sp-n3',
    icon: 'bell',
    title: 'Rohan reported Tuesday’s scam call to the government.',
    body: 'You need not do anything.',
    primary: {key: 'ok', label: 'All right'},
  },
  seniorNoticeLeft: {
    kind: 'notice',
    id: 'sp-n4',
    icon: 'person',
    title: 'Rohan’s account has closed.',
    body: 'You are still protected. Would you like someone else to get your alerts?',
    primary: {key: 'not_now', label: 'Not now'},
    secondary: {key: 'choose', label: 'Choose someone'},
  },
};

export function demoSenior(scenario: SeniorScenario): SeniorData {
  return {
    answering: scenario !== 'seniorBroken',
    reachable: ['Rohan', 'Dr Mehta'],
    family: [
      {id: 'sf1', name: 'Rohan', number: '+919876512345'},
      {id: 'sf2', name: 'Sunita', number: '+919820011223'},
    ],
    calls:
      scenario === 'seniorEmpty'
        ? []
        : [
            {
              id: 'sc1',
              who: 'Dr Mehta’s clinic',
              gist: 'Your appointment is Tuesday at 11',
              when: 'This morning',
              audio: sample,
            },
            {
              id: 'sc2',
              who: 'The gas agency',
              gist: 'Your cylinder comes tomorrow',
              when: 'This morning',
              audio: sample,
            },
            {
              id: 'sc3',
              who: '',
              gist: 'A caller pretending to be the police was stopped.',
              when: 'Yesterday',
              scam: true,
            },
          ],
    prompt: prompts[scenario] ?? null,
  };
}
