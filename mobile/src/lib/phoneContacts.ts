import {
  Contact,
  ContactField,
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-contacts';
import {Platform} from 'react-native';
import {PhoneContact} from '../api/types';

export type PhoneContactsResult =
  | {status: 'ok'; contacts: PhoneContact[]}
  /** The user said no. `canAsk` is false when only Settings can change it. */
  | {status: 'denied'; canAsk: boolean}
  /** A browser has no address book to read. */
  | {status: 'unavailable'};

type Raw = {
  givenName?: string | null;
  familyName?: string | null;
  fullName?: string | null;
  company?: string | null;
  phones?: {number?: string | null}[] | null;
};

/** A person's name as the phone shows it, or the company for a business. */
function nameOf(c: Raw): string {
  const parts = [c.givenName, c.familyName].filter(Boolean).join(' ').trim();
  return parts || (c.fullName ?? '').trim() || (c.company ?? '').trim();
}

/**
 * Turns the address book's rows into what the server takes: a name and
 * numbers, and nothing else. A row with no name or no number is left out.
 */
export function toPhoneContacts(rows: Raw[]): PhoneContact[] {
  const out: PhoneContact[] = [];
  for (const row of rows) {
    const name = nameOf(row);
    const numbers = [
      ...new Set(
        (row.phones ?? [])
          .map(p => (p.number ?? '').trim())
          .filter(n => n.replace(/\D/g, '').length >= 8),
      ),
    ];
    if (name && numbers.length > 0) {
      out.push({name, numbers});
    }
  }
  return out;
}

/**
 * Asks the system for the address book (showing its permission dialog the
 * first time) and reads names and phone numbers only.
 */
export async function readPhoneContacts(): Promise<PhoneContactsResult> {
  if (Platform.OS === 'web') {
    return {status: 'unavailable'};
  }
  let permission = await getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await requestPermissionsAsync();
  }
  if (!permission.granted) {
    return {status: 'denied', canAsk: permission.canAskAgain};
  }
  const rows = await Contact.getAllDetails([
    ContactField.GIVEN_NAME,
    ContactField.FAMILY_NAME,
    ContactField.FULL_NAME,
    ContactField.COMPANY,
    ContactField.PHONES,
  ]);
  return {status: 'ok', contacts: toPhoneContacts(rows as Raw[])};
}
