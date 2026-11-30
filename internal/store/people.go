package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"os"
	"time"

	"github.com/neeveshjain/CallSaathi/internal/id"
	"github.com/neeveshjain/CallSaathi/internal/policy"
)

// User is the account the agent answers for.
type User struct {
	ID       string
	MSISDN   string
	Name     string
	Language string
	Voice    string
	Mode     policy.Mode
	Senior   bool
	// DID is the CallSaathi number that answers for this user.
	DID string
	// QuietUntil is when Do Not Disturb ends; nil when it is off.
	QuietUntil *time.Time
	// Settings is the JSON object of settings the app has changed.
	Settings  string
	SetupDone bool
}

// ModeAt is the mode in force at a moment: Do Not Disturb while a quiet
// session is running, otherwise the user's standing mode.
func (u User) ModeAt(now time.Time) policy.Mode {
	if u.QuietUntil != nil && now.Before(*u.QuietUntil) {
		return policy.DND
	}
	return u.Mode
}

// Contact is a saved person and every number saved for them.
type Contact struct {
	ID       string
	Name     string
	Relation string
	Groups   []string
	Priority bool
	Numbers  []string
}

// Seed is the shape of seed/demo.json.
type Seed struct {
	User struct {
		Name     string `json:"name"`
		Language string `json:"language"`
		Voice    string `json:"voice"`
		Mode     string `json:"mode"`
	} `json:"user"`
	Contacts []struct {
		Name     string   `json:"name"`
		Relation string   `json:"relation"`
		Groups   []string `json:"groups"`
		Priority bool     `json:"priority"`
		Numbers  []string `json:"numbers"`
	} `json:"contacts"`
	Rules []struct {
		Type     string          `json:"type"`
		Payload  json.RawMessage `json:"payload"`
		Sentence string          `json:"sentence"`
		Source   string          `json:"source"`
	} `json:"rules"`
}

// ReadSeed loads a seed file.
func ReadSeed(path string) (Seed, error) {
	var seed Seed
	body, err := os.ReadFile(path)
	if err != nil {
		return seed, err
	}
	return seed, json.Unmarshal(body, &seed)
}

// SeedIfEmpty creates the one demo user, their contacts and starting rules
// when the database has no user. It reports whether it seeded.
func (s *Store) SeedIfEmpty(ctx context.Context, seed Seed, msisdn, did string, now time.Time) (bool, error) {
	var users int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM user`).Scan(&users); err != nil {
		return false, err
	}
	if users > 0 {
		return false, nil
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer func() { _ = tx.Rollback() }()

	userID := id.New()
	mode := seed.User.Mode
	if mode == "" {
		mode = string(policy.Backup)
	}
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO user (id, msisdn, name, language, voice, mode, did) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		userID, msisdn, seed.User.Name, seed.User.Language, seed.User.Voice, mode, did); err != nil {
		return false, err
	}
	for _, c := range seed.Contacts {
		contactID := id.New()
		groups, err := json.Marshal(c.Groups)
		if err != nil {
			return false, err
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO contact (id, user_id, name, relation, groups, priority) VALUES (?, ?, ?, ?, ?, ?)`,
			contactID, userID, c.Name, nullable(c.Relation), string(groups), c.Priority); err != nil {
			return false, err
		}
		for _, n := range c.Numbers {
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO contact_number (contact_id, msisdn) VALUES (?, ?)`, contactID, n); err != nil {
				return false, err
			}
		}
	}
	for _, r := range seed.Rules {
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO rule (id, user_id, type, payload, sentence, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
			id.New(), userID, r.Type, string(r.Payload), r.Sentence, r.Source, stamp(now)); err != nil {
			return false, err
		}
	}
	return true, tx.Commit()
}

// User returns the one user.
func (s *Store) User(ctx context.Context) (User, error) {
	var u User
	var mode string
	var quiet sql.NullString
	err := s.db.QueryRowContext(ctx,
		`SELECT id, msisdn, name, language, voice, mode, senior_flag, did, quiet_until, settings, setup_done
		   FROM user LIMIT 1`).
		Scan(&u.ID, &u.MSISDN, &u.Name, &u.Language, &u.Voice, &mode, &u.Senior, &u.DID,
			&quiet, &u.Settings, &u.SetupDone)
	u.Mode, u.QuietUntil = policy.Mode(mode), parsePtr(quiet)
	return u, found(err)
}

// SetQuiet starts Do Not Disturb until the given time, or ends it with nil.
func (s *Store) SetQuiet(ctx context.Context, until *time.Time) error {
	return affected(s.db.ExecContext(ctx, `UPDATE user SET quiet_until = ?`, stampPtr(until)))
}

// SetUserNumber records the user's own mobile number, as entered in the app.
func (s *Store) SetUserNumber(ctx context.Context, msisdn string) error {
	return affected(s.db.ExecContext(ctx, `UPDATE user SET msisdn = ?`, msisdn))
}

// SetSetupDone records whether setup has been finished.
func (s *Store) SetSetupDone(ctx context.Context, done bool) error {
	return affected(s.db.ExecContext(ctx, `UPDATE user SET setup_done = ?`, done))
}

// SaveSettings stores the app's changed settings, and the two that the
// agent also reads: the user's name and language.
func (s *Store) SaveSettings(ctx context.Context, settings, name, language string) error {
	return affected(s.db.ExecContext(ctx,
		`UPDATE user SET settings = ?, name = ?, language = ?`, settings, name, language))
}

// Contact returns one saved person.
func (s *Store) Contact(ctx context.Context, contactID string) (Contact, error) {
	var c Contact
	var groups string
	err := s.db.QueryRowContext(ctx,
		`SELECT id, name, COALESCE(relation, ''), groups, priority FROM contact WHERE id = ?`, contactID).
		Scan(&c.ID, &c.Name, &c.Relation, &groups, &c.Priority)
	if err != nil {
		return c, found(err)
	}
	_ = json.Unmarshal([]byte(groups), &c.Groups)
	c.Numbers, err = s.numbersOf(ctx, c.ID)
	return c, err
}

// SetPriority says whether a person rings in every mode.
func (s *Store) SetPriority(ctx context.Context, contactID string, priority bool) error {
	return affected(s.db.ExecContext(ctx, `UPDATE contact SET priority = ? WHERE id = ?`, priority, contactID))
}

// SetGroup moves a person into one group, or out of all groups with "".
func (s *Store) SetGroup(ctx context.Context, contactID, group string) error {
	groups := "[]"
	if group != "" {
		body, err := json.Marshal([]string{group})
		if err != nil {
			return err
		}
		groups = string(body)
	}
	return affected(s.db.ExecContext(ctx, `UPDATE contact SET groups = ? WHERE id = ?`, groups, contactID))
}

// Reset deletes the user and everything that belongs to them. The schema
// cascades from the user row.
func (s *Store) Reset(ctx context.Context) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM user`)
	return err
}

// Contacts lists saved people, priority first, then by name.
func (s *Store) Contacts(ctx context.Context) ([]Contact, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, name, COALESCE(relation, ''), groups, priority FROM contact ORDER BY priority DESC, name`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var out []Contact
	for rows.Next() {
		var c Contact
		var groups string
		if err := rows.Scan(&c.ID, &c.Name, &c.Relation, &groups, &c.Priority); err != nil {
			return nil, err
		}
		_ = json.Unmarshal([]byte(groups), &c.Groups)
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for i := range out {
		if out[i].Numbers, err = s.numbersOf(ctx, out[i].ID); err != nil {
			return nil, err
		}
	}
	return out, nil
}

func (s *Store) numbersOf(ctx context.Context, contactID string) ([]string, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT msisdn FROM contact_number WHERE contact_id = ? ORDER BY msisdn`, contactID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var out []string
	for rows.Next() {
		var n string
		if err := rows.Scan(&n); err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, rows.Err()
}

// Hash returns the keyed hash of a number, as stored.
func (s *Store) Hash(msisdn string) string { return id.HashNumber(s.pepper, msisdn) }

// LookupCaller builds what the rules engine needs to know about a calling
// number. It looks only at the number: any saved number for a contact
// matches (PRI-5), and nothing the caller says is involved. It also
// returns the matching contact, or nil for an unknown number.
func (s *Store) LookupCaller(ctx context.Context, msisdn string, now time.Time) (policy.Caller, *Contact, error) {
	caller := policy.Caller{}
	if msisdn == "" {
		return caller, nil, nil
	}
	caller.NumberHash = s.Hash(msisdn)

	var c Contact
	var groups string
	err := s.db.QueryRowContext(ctx,
		`SELECT c.id, c.name, COALESCE(c.relation, ''), c.groups, c.priority
		   FROM contact c JOIN contact_number n ON n.contact_id = c.id
		  WHERE n.msisdn = ? LIMIT 1`, msisdn).
		Scan(&c.ID, &c.Name, &c.Relation, &groups, &c.Priority)
	var contact *Contact
	switch err = found(err); {
	case err == nil:
		_ = json.Unmarshal([]byte(groups), &c.Groups)
		if c.Numbers, err = s.numbersOf(ctx, c.ID); err != nil {
			return caller, nil, err
		}
		contact = &c
		caller.Known, caller.ContactID, caller.Groups, caller.Priority = true, c.ID, c.Groups, c.Priority
	case errors.Is(err, ErrNotFound):
	default:
		return caller, nil, err
	}

	var blockedAt string
	err = s.db.QueryRowContext(ctx,
		`SELECT created_at FROM block
		  WHERE msisdn_hash = ? AND (expires_at IS NULL OR expires_at > ?)`,
		caller.NumberHash, stamp(now)).Scan(&blockedAt)
	switch err = found(err); {
	case err == nil:
		caller.Blocked = true
		var since int
		if err := s.db.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM call WHERE caller_msisdn_hash = ? AND started_at > ?`,
			caller.NumberHash, blockedAt).Scan(&since); err != nil {
			return caller, contact, err
		}
		caller.RepeatBlocked = since > 0
	case errors.Is(err, ErrNotFound):
	default:
		return caller, contact, err
	}
	return caller, contact, nil
}

// ImportContact is one person from the phone's address book. Numbers are
// already in E.164 form.
type ImportContact struct {
	Name    string
	Numbers []string
}

// ImportContacts saves people from the phone's address book. A person is
// matched to one already saved by any shared number: then their name is
// brought up to date and new numbers are added, and what the user set for
// them here (group, priority) is kept. Nobody is ever removed. Past calls
// from an imported number are linked to the person, so the call list shows
// their name. It reports how many people were added and how many changed.
func (s *Store) ImportContacts(ctx context.Context, people []ImportContact) (added, updated int, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, 0, err
	}
	defer func() { _ = tx.Rollback() }()

	var userID string
	if err := tx.QueryRowContext(ctx, `SELECT id FROM user LIMIT 1`).Scan(&userID); err != nil {
		return 0, 0, found(err)
	}
	// Who owns each saved number.
	owner := map[string]string{}
	rows, err := tx.QueryContext(ctx, `SELECT msisdn, contact_id FROM contact_number`)
	if err != nil {
		return 0, 0, err
	}
	for rows.Next() {
		var n, c string
		if err := rows.Scan(&n, &c); err != nil {
			_ = rows.Close()
			return 0, 0, err
		}
		owner[n] = c
	}
	if err := rows.Close(); err != nil {
		return 0, 0, err
	}

	for _, p := range people {
		contactID := ""
		for _, n := range p.Numbers {
			if c, ok := owner[n]; ok {
				contactID = c
				break
			}
		}
		isNew, changed := contactID == "", false
		if isNew {
			contactID = id.New()
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO contact (id, user_id, name) VALUES (?, ?, ?)`, contactID, userID, p.Name); err != nil {
				return 0, 0, err
			}
			added++
		} else {
			res, err := tx.ExecContext(ctx,
				`UPDATE contact SET name = ? WHERE id = ? AND name <> ?`, p.Name, contactID, p.Name)
			if err != nil {
				return 0, 0, err
			}
			if n, _ := res.RowsAffected(); n > 0 {
				changed = true
			}
		}
		for _, n := range p.Numbers {
			if _, taken := owner[n]; taken {
				// Already saved, for this person or another: left as it is.
				continue
			}
			if _, err := tx.ExecContext(ctx,
				`INSERT INTO contact_number (contact_id, msisdn) VALUES (?, ?)`, contactID, n); err != nil {
				return 0, 0, err
			}
			owner[n] = contactID
			changed = true
			if _, err := tx.ExecContext(ctx,
				`UPDATE call SET contact_id = ? WHERE contact_id IS NULL AND caller_msisdn_hash = ?`,
				contactID, s.Hash(n)); err != nil {
				return 0, 0, err
			}
		}
		if changed && !isNew {
			updated++
		}
	}
	return added, updated, tx.Commit()
}
