import { useEffect, useId, useState } from 'react';
import InitialsAvatar from '../InitialsAvatar';
import {
  getProfileImage,
  uploadProfileImage,
  removeProfileImage,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from '../../services/profileImages';
import styles from './ProfileImage.module.css';

export default function ProfileImage({ name }) {
  const id = useId();
  const [imageUrl, setImageUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    getProfileImage()
      .then((data) => {
        if (active) setImageUrl(data.imageUrl);
      })
      .catch(() => {
        if (active)
          setError('Unable to load your profile image. Reload to try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    if (!IMAGE_TYPES.includes(file.type) || file.size === 0) {
      setError('Choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 2 MiB or smaller.');
      return;
    }
    setSaving(true);
    try {
      const data = await uploadProfileImage(file);
      setImageUrl(data.imageUrl);
      setMessage('Profile image saved.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await removeProfileImage();
      setImageUrl(null);
      setMessage('Profile image removed.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.container}>
      {imageUrl ? (
        <img
          className={styles.image}
          src={imageUrl}
          alt={`${name}'s profile`}
        />
      ) : (
        <InitialsAvatar name={name} size="large" />
      )}
      <label htmlFor={id}>
        {imageUrl ? 'Replace profile image' : 'Upload profile image'}
      </label>
      <input
        id={id}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        disabled={loading || saving}
        onChange={upload}
        aria-describedby={`${id}-help`}
      />
      <p id={`${id}-help`}>JPEG, PNG, or WebP. Maximum 2 MiB.</p>
      {imageUrl && (
        <button
          type="button"
          className="secondary-button"
          disabled={saving || loading}
          onClick={remove}
        >
          Remove profile image
        </button>
      )}
      <p role="status">
        {loading ? 'Loading image…' : saving ? 'Saving image…' : message}
      </p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
