import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const emptyForm = { name: '', phone: '', email: '', parentName: '', parentPhone: '', notes: '' };

function enquiryCode() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const suffix = (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)).replaceAll('-', '').slice(0, 6).toUpperCase();
  return `ENQ-${date}-${suffix}`;
}

export default function EnquiriesPanel({ instituteId, userId }) {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: loadError } = await supabase
      .from('enquiries')
      .select('id, enquiry_code, student_name, student_phone, student_email, status, priority, created_at')
      .eq('institute_id', instituteId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (loadError) {
      setError(loadError.message);
      setRecords([]);
    } else {
      setRecords(data || []);
    }
    setLoading(false);
  }, [instituteId]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  async function handleStatusChange(record, nextStatus) {
    setError('');
    const { error: updateError } = await supabase.from('enquiries')
      .update({ status: nextStatus })
      .eq('id', record.id)
      .eq('institute_id', instituteId);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, status: nextStatus } : item));
    setNotice('Enquiry status updated in Supabase.');
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      institute_id: instituteId,
      enquiry_code: enquiryCode(),
      student_name: form.name.trim(),
      student_phone: form.phone.trim() || null,
      student_email: form.email.trim() || null,
      parent_name: form.parentName.trim() || null,
      parent_phone: form.parentPhone.trim() || null,
      notes: form.notes.trim() || null,
      status: 'new',
      priority: 'normal',
      created_by: userId,
    };

    const { data, error: saveError } = await supabase
      .from('enquiries')
      .insert(payload)
      .select('id, enquiry_code, student_name, student_phone, student_email, status, priority, created_at')
      .single();

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    setRecords((current) => [data, ...current]);
    setForm(emptyForm);
    setShowForm(false);
    setNotice('Enquiry saved successfully in the database.');
    setSaving(false);
  }

  return (
    <section className="panel db-records-panel">
      <div className="db-records-header">
        <div>
          <span className="eyebrow">ADMITCRM · LIVE DATABASE</span>
          <h2>Enquiries</h2>
          <p>Records are loaded from this institute’s Supabase database.</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => { setShowForm((value) => !value); setError(''); setNotice(''); }}>
          {showForm ? 'Close form' : 'Add enquiry'} <span>{showForm ? '−' : '+'}</span>
        </button>
      </div>

      {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
      {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

      {showForm && (
        <form className="db-enquiry-form" onSubmit={handleCreate}>
          <label>Student name <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={120} placeholder="Student full name" /></label>
          <label>Student phone <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength={30} placeholder="Phone number" /></label>
          <label>Student email <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength={254} placeholder="student@example.com" /></label>
          <label>Parent / guardian name <input value={form.parentName} onChange={(event) => setForm({ ...form, parentName: event.target.value })} maxLength={120} placeholder="Parent name" /></label>
          <label>Parent phone <input value={form.parentPhone} onChange={(event) => setForm({ ...form, parentPhone: event.target.value })} maxLength={30} placeholder="Parent phone" /></label>
          <label className="db-enquiry-wide">Notes <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={3} placeholder="Enquiry details or follow-up notes" /></label>
          <div className="db-enquiry-actions">
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save enquiry'}</button>
          </div>
        </form>
      )}

      <div className="db-records-toolbar">
        <span>{records.length} {records.length === 1 ? 'enquiry' : 'enquiries'}</span>
        <button type="button" className="db-refresh-button" onClick={loadRecords} disabled={loading}>{loading ? 'Loading…' : 'Refresh records'}</button>
      </div>

      {loading ? (
        <div className="db-empty-state">Loading enquiries from Supabase…</div>
      ) : records.length === 0 ? (
        <div className="db-empty-state">No enquiries have been saved in this institute yet. Use “Add enquiry” to create the first record.</div>
      ) : (
        <div className="db-table-wrap">
          <table className="db-table">
            <thead><tr><th>Enquiry ID</th><th>Student</th><th>Contact</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td><b>{record.enquiry_code}</b></td>
                  <td>{record.student_name}</td>
                  <td>{record.student_phone || record.student_email || '—'}</td>
                  <td><select className="db-status-select" value={record.status} onChange={(event) => handleStatusChange(record, event.target.value)}>
                    {['new','contacted','qualified','demo_test','application','offer','admitted','not_interested','lost','on_hold','disqualified'].map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
                  </select></td>
                  <td>{new Date(record.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
