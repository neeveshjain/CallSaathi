import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Scenario, createMockClient} from '../src/api/mock';
import {BlockedScreen} from '../src/screens/you/BlockedScreen';
import {KnowsScreen} from '../src/screens/you/KnowsScreen';
import {PeopleScreen} from '../src/screens/you/PeopleScreen';
import {YouScreen} from '../src/screens/you/YouScreen';
import {strings} from '../src/strings';
import {palettes} from '../src/theme/tokens';
import {renderScreen} from '../test-utils/render';

const client = (s: Scenario = 'healthy') => createMockClient(s, 0);

describe('YouScreen (P-53)', () => {
  it('lists every destination and opens the one tapped', async () => {
    const onOpen = jest.fn();
    await renderScreen(<YouScreen onOpen={onOpen} />, client());
    for (const label of [
      'People',
      'What Saathi knows',
      'Tasks',
      'Reminders',
      'Family',
      'Languages and voice',
      'When I tell you things',
      'Forwarding',
      'Privacy and recordings',
      'Your plan',
      'Help',
      'About',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('you-knows'));
    expect(onOpen).toHaveBeenCalledWith('knows');
  });

  it('says in words when forwarding is broken, with no red dot', async () => {
    await renderScreen(
      <YouScreen onOpen={jest.fn()} />,
      client('brokenForwarding'),
    );
    expect(await screen.findByText('Not working since 9:12 am')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain(
      palettes.light.danger,
    );
  });

  it('says when the plan has ended', async () => {
    await renderScreen(
      <YouScreen onOpen={jest.fn()} />,
      client('paymentLapsed'),
    );
    expect(await screen.findByText('Ended on 3 March')).toBeTruthy();
  });
});

describe('PeopleScreen (P-28)', () => {
  const show = async (s: Scenario = 'healthy', c = client(s)) => {
    const onOpenBlocked = jest.fn();
    await renderScreen(
      <PeopleScreen onBack={jest.fn()} onOpenBlocked={onOpenBlocked} />,
      c,
    );
    return {onOpenBlocked, c};
  };

  it('imports the phone’s contacts: asks the system, sends names and numbers only', async () => {
    const {c} = await show();
    const sent = jest.spyOn(c, 'importContacts');
    await fireEvent.press(await screen.findByTestId('people-import'));
    expect(await screen.findByText(strings.people.imported(2, 0))).toBeTruthy();
    expect(sent).toHaveBeenCalledWith([
      {name: 'Sanjay Gupta', numbers: ['+91 90000 12345']},
      {name: 'City Couriers', numbers: ['020 4000 1234']},
    ]);
  });

  it('adds a saved person to those who always get through, found by name', async () => {
    await show();
    await fireEvent.press(await screen.findByTestId('people-add'));
    expect(await screen.findByText('Anil Deshmukh')).toBeTruthy();
    // People who already get through are not offered again.
    expect(screen.queryByTestId('add-p1')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('people-add-search'), 'meer');
    expect(screen.queryByText('Anil Deshmukh')).toBeNull();
    await fireEvent.press(screen.getByTestId('add-p11'));

    expect(
      await screen.findByText(strings.people.added('Dr. Meera Rao')),
    ).toBeTruthy();
    expect(await screen.findByTestId('person-p11')).toBeTruthy();
  });

  it('says where to allow contacts when the system refuses', async () => {
    const contacts = jest.requireMock('expo-contacts') as {
      requestPermissionsAsync: jest.Mock;
    };
    contacts.requestPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
    });
    const {c} = await show();
    const sent = jest.spyOn(c, 'importContacts');
    await fireEvent.press(await screen.findByTestId('people-import'));
    expect(await screen.findByText(strings.people.importDenied)).toBeTruthy();
    expect(sent).not.toHaveBeenCalled();
  });

  it('shows priority people, groups, blocked count and contact scope', async () => {
    const {onOpenBlocked} = await show();
    expect(
      await screen.findByText('Always get through · 3 people'),
    ).toBeTruthy();
    expect(screen.getByText('Amma')).toBeTruthy();
    expect(screen.getByText('Mother')).toBeTruthy();
    expect(screen.getByText('Rings in every mode · 2 numbers')).toBeTruthy();
    expect(screen.getAllByText('Rings in every mode')).toHaveLength(2);
    expect(screen.getByText('Asked not to be called by Saathi')).toBeTruthy();
    expect(screen.getByText('Family 4')).toBeTruthy();
    expect(screen.getByText('Services 3')).toBeTruthy();
    expect(
      screen.getByText('Saathi can see: your important people only'),
    ).toBeTruthy();
    expect(screen.getByText('change')).toBeTruthy();
    await fireEvent.press(screen.getByText('Blocked · 2 numbers'));
    expect(onOpenBlocked).toHaveBeenCalledTimes(1);
  });

  it('long-press: remove from important, with Undo', async () => {
    const c = client();
    const remove = jest.spyOn(c, 'removePriority');
    await show('healthy', c);
    await fireEvent(await screen.findByTestId('person-p2'), 'longPress');
    expect(screen.getByText('Add to a group')).toBeTruthy();
    expect(screen.getByText('Block this number')).toBeTruthy();
    await fireEvent.press(screen.getByText('Remove from important'));
    expect(remove).toHaveBeenCalledWith('p2');
    expect(
      await screen.findByText(
        'Priya Sharma is no longer on your important list',
      ),
    ).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText('Always get through · 2 people')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByText('Undo'));
    expect(
      await screen.findByText('Always get through · 3 people'),
    ).toBeTruthy();
  });

  it('long-press: add to a group', async () => {
    const c = client();
    const setGroup = jest.spyOn(c, 'setPersonGroup');
    await show('healthy', c);
    await fireEvent(await screen.findByTestId('person-p2'), 'longPress');
    await fireEvent.press(screen.getByText('Add to a group'));
    await fireEvent.press(screen.getByTestId('group-clients'));
    expect(setGroup).toHaveBeenCalledWith('p2', 'clients');
    expect(await screen.findByText('Priya Sharma is in Clients')).toBeTruthy();
  });

  it('nothing shared: says everyone is treated as unknown', async () => {
    await show('firstRun');
    expect(
      await screen.findByText(
        'Contacts not shared — everyone is treated as unknown',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText('Add the people who should always get through.'),
    ).toBeTruthy();
  });
});

describe('BlockedScreen (P-29)', () => {
  it('shows masked numbers with reason, expiry, and unblocks with Undo', async () => {
    const c = client();
    const unblock = jest.spyOn(c, 'unblockNumber');
    await renderScreen(<BlockedScreen onBack={jest.fn()} />, c);
    expect(await screen.findByText('+91 97••• 1122')).toBeTruthy();
    expect(screen.getByText(/^Ended as a scam on \d+ \w+$/)).toBeTruthy();
    expect(screen.getByText(/^Blocked until \d+ \w+$/)).toBeTruthy();
    expect(screen.getByText(/^You blocked this on \d+ \w+$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('unblock-b2'));
    expect(unblock).toHaveBeenCalledWith('b2');
    expect(
      await screen.findByText('+91 98••• 4471 is no longer blocked'),
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('blocked-b2')).toBeNull());
    await fireEvent.press(screen.getByText('Undo'));
    expect(await screen.findByTestId('blocked-b2')).toBeTruthy();
  });

  it('empty: one quiet line', async () => {
    await renderScreen(
      <BlockedScreen onBack={jest.fn()} />,
      client('firstRun'),
    );
    expect(await screen.findByText('No blocked numbers.')).toBeTruthy();
  });
});

describe('KnowsScreen (P-30, P-31)', () => {
  it('lists facts by section, each with its source', async () => {
    await renderScreen(<KnowsScreen onBack={jest.fn()} />, client());
    expect(
      await screen.findByText('Everything I’ve learnt. Delete anything.'),
    ).toBeTruthy();
    for (const header of [
      'Your hours',
      'Your routines',
      'What you’re looking for',
      'Calls you’re expecting',
    ]) {
      expect(screen.getByText(header)).toBeTruthy();
    }
    expect(screen.getByText('You’re at the gym 6 to 7 am')).toBeTruthy();
    expect(screen.getAllByText(/^you said · \d+ \w+$/).length).toBeGreaterThan(
      1,
    );
    expect(screen.getByText('from your calendar')).toBeTruthy();
    expect(screen.getByText(/^noticed, you agreed · \d+ \w+$/)).toBeTruthy();
    expect(screen.getByText('Waiting since this morning')).toBeTruthy();
    expect(screen.getByText('Your calendar says otherwise')).toBeTruthy();
  });

  it('deletes a fact with Undo', async () => {
    const c = client();
    const del = jest.spyOn(c, 'deleteFact');
    await renderScreen(<KnowsScreen onBack={jest.fn()} />, c);
    await screen.findByText('You’re at the gym 6 to 7 am');
    await fireEvent.press(screen.getByTestId('fact-f2-action'));
    expect(del).toHaveBeenCalledWith('f2');
    expect(await screen.findByText('Deleted')).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByText('You’re at the gym 6 to 7 am')).toBeNull(),
    );
    await fireEvent.press(screen.getByText('Undo'));
    expect(await screen.findByText('You’re at the gym 6 to 7 am')).toBeTruthy();
  });

  it('an observation stays a question until answered yes', async () => {
    const c = client();
    const answer = jest.spyOn(c, 'answerSuggestion');
    await renderScreen(<KnowsScreen onBack={jest.fn()} />, c);
    expect(await screen.findByText('I noticed')).toBeTruthy();
    expect(
      screen.getByText('You’ve declined five insurance calls this week.'),
    ).toBeTruthy();
    expect(screen.getByText('Should I decline them for you?')).toBeTruthy();
    expect(answer).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Yes, do that'));
    expect(answer).toHaveBeenCalledWith('s1', true);
    expect(await screen.findByText('No insurance calls')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('I noticed')).toBeNull());
  });

  it('answering no dismisses it and creates nothing', async () => {
    const c = client();
    await renderScreen(<KnowsScreen onBack={jest.fn()} />, c);
    await screen.findByText('I noticed');
    await fireEvent.press(screen.getByText('No'));
    await waitFor(() => expect(screen.queryByText('I noticed')).toBeNull());
    expect(screen.queryByTestId('undo-bar')).toBeNull();
  });

  it('offers "Ask me what I know"', async () => {
    const onAsk = jest.fn();
    await renderScreen(
      <KnowsScreen onBack={jest.fn()} onAsk={onAsk} />,
      client(),
    );
    await fireEvent.press(await screen.findByTestId('knows-ask'));
    expect(onAsk).toHaveBeenCalledTimes(1);
  });
});
