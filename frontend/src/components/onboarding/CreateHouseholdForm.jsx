import { useState } from 'react';
import styles from './CreateHouseholdForm.module.css';

export default function CreateHouseholdForm({ createHousehold, onSuccess }) {
  const [householdName, setHouseholdName] = useState('');
  const [createError, setCreateError] = useState('');

  async function handleCreate(event) {
    event.preventDefault();

    if (!householdName.trim()) {
      setCreateError('Enter a household name.');
      return;
    }

    try {
      await createHousehold(householdName);
      onSuccess();
    } catch (error) {
      setCreateError(error.message);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleCreate}>
      <label htmlFor="household-name">Household name</label>
      <input
        id="household-name"
        type="text"
        value={householdName}
        onChange={(event) => {
          setHouseholdName(event.target.value);
          setCreateError('');
        }}
        placeholder="Example: Gary Chiu's House"
      />

      {createError && <p className="form-error">{createError}</p>}

      <button type="submit" className="secondary-button">
        Create household
      </button>
    </form>
  );
}
