import React, { useState, useEffect } from 'react';
import { request } from '../utils';

export default function Settings() {
  const [appName, setAppName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#2c4035');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    request('/api/settings')
      .then(data => {
        setAppName(data.appName);
        setLogoUrl(data.logoUrl);
        setPrimaryColor(data.primaryColor);
        setPreview(data.logoUrl);
      })
      .catch(console.error);
  }, []);

  const handleLogo = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoUrl(reader.result);
      setPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    await request('/api/settings', {
      method: 'POST',
      body: JSON.stringify({ appName, logoUrl, primaryColor })
    });
    alert('Pengaturan disimpan');
  };

  return (
    <div className="user-form">
      <h3>Pengaturan Aplikasi</h3>
      <div className="field">
        <label>Nama Aplikasi</label>
        <input value={appName} onChange={e => setAppName(e.target.value)} />
      </div>
      <div className="field">
        <label>Logo (upload)</label>
        <input type="file" accept="image/*" onChange={handleLogo} />
        {preview && <img src={preview} alt="logo preview" style={{ width: 80, marginTop: 8 }} />}
      </div>
      <div className="field">
        <label>Warna Utama</label>
        <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} />
      </div>
      <button className="primary-button" onClick={save}>Simpan</button>
    </div>
  );
}
