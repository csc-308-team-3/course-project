import { useState } from 'react';
import styles from './JoinHouseholdForm.module.css';

export default function JoinHouseholdForm({ joinHousehold, onSuccess }) {
  const [inviteCode, setInviteCode] = useState('');
  const [joinError, setJoinError] = useState('');

  async function handleJoin(event) {
    event.preventDefault();

    if (!inviteCode.trim()) {
      setJoinError('Enter an invite code to join a household.');
      return;
    }

    try {
      await joinHousehold(inviteCode);
      onSuccess();
    } catch (error) {
      setJoinError(error.message);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleJoin}>
      <label htmlFor="invite-code">Household invite code</label>
      <input
        id="invite-code"
        type="text"
        value={inviteCode}
        onChange={(event) => {
          setInviteCode(event.target.value);
          setJoinError('');
        }}
        placeholder="Example: A1B2C3"
      />

      {joinError && <p className="form-error">{joinError}</p>}

      <button type="submit" className="primary-button">
        Join household
      </button>
    </form>
  );
}
