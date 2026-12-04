import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const CONFIG = {
  courses: {
    title: 'Courses',
    table: 'courses',
    description: 'Create and maintain the institute course catalogue.',
    select: 'id,name,code,course_level,duration_label,description,status,created_at',
    order: 'name',
    columns: [['Course', 'name'], ['Code', 'code'], ['Level', 'course_level'], ['Duration', 'duration_label'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['active', 'inactive', 'archived'],
    fields: [
      { name: 'name', label: 'Course name', required: true, maxLength: 120 },
      { name: 'code', label: 'Course code', maxLength: 40 },
      { name: 'course_level', label: 'Level / Class', maxLength: 80 },
      { name: 'duration_label', label: 'Duration', maxLength: 60 },
      { name: 'description', label: 'Description', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      created_by: ctx.userId,
      name: form.name.trim(),
      code: form.code.trim() || null,
      course_level: form.course_level.trim() || null,
      duration_label: form.duration_label.trim() || null,
      description: form.description.trim() || null,
      status: 'active'
    }),
    update: (form) => ({
      name: form.name.trim(),
      code: form.code.trim() || null,
      course_level: form.course_level.trim() || null,
      duration_label: form.duration_label.trim() || null,
      description: form.description.trim() || null
    })
  },
  subjects: {
    title: 'Subjects',
    table: 'subjects',
    description: 'Organise courses into subjects such as Physics, Chemistry, Biology and Mathematics.',
    select: 'id,name,code,description,course_id,course:courses(name),created_at',
    order: 'name',
    columns: [['Subject', 'name'], ['Code', 'code'], ['Course', 'course.name'], ['Description', 'description']],
    options: ['courses'],
    fields: [
      { name: 'course_id', label: 'Course', type: 'select', options: 'courses', required: true },
      { name: 'name', label: 'Subject name', required: true, maxLength: 120 },
      { name: 'code', label: 'Subject code', maxLength: 40 },
      { name: 'description', label: 'Description', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      course_id: form.course_id,
      name: form.name.trim(),
      code: form.code.trim() || null,
      description: form.description.trim() || null
    }),
    update: (form) => ({
      course_id: form.course_id,
      name: form.name.trim(),
      code: form.code.trim() || null,
      description: form.description.trim() || null
    })
  },
  chapters: {
    title: 'Chapters',
    table: 'chapters',
    description: 'Build the chapter sequence for every subject. Lessons will be attached to these chapters.',
    select: 'id,title,sequence_no,description,subject_id,subject:subjects(name),created_at',
    order: 'sequence_no',
    columns: [['Chapter', 'title'], ['Subject', 'subject.name'], ['Sequence', 'sequence_no'], ['Description', 'description']],
    options: ['subjects'],
    fields: [
      { name: 'subject_id', label: 'Subject', type: 'select', options: 'subjects', required: true },
      { name: 'title', label: 'Chapter title', required: true, maxLength: 180 },
      { name: 'sequence_no', label: 'Chapter number / sequence', type: 'number', min: 1, required: true },
      { name: 'description', label: 'Chapter description', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      subject_id: form.subject_id,
      title: form.title.trim(),
      sequence_no: Number(form.sequence_no),
      description: form.description.trim() || null
    }),
    update: (form) => ({
      subject_id: form.subject_id,
      title: form.title.trim(),
      sequence_no: Number(form.sequence_no),
      description: form.description.trim() || null
    })
  },
  batches: {
    title: 'Batches',
    table: 'batches',
    description: 'Create teaching groups and link each batch to a course and academic dates.',
    select: 'id,name,code,start_date,end_date,status,course_id,course:courses(name),created_at',
    order: 'name',
    columns: [['Batch', 'name'], ['Code', 'code'], ['Course', 'course.name'], ['Start', 'start_date'], ['End', 'end_date'], ['Status', 'status']],
    options: ['courses'],
    statusColumn: 'status',
    statuses: ['active', 'upcoming', 'completed', 'archived'],
    fields: [
      { name: 'name', label: 'Batch name', required: true, maxLength: 120 },
      { name: 'code', label: 'Batch code', maxLength: 40 },
      { name: 'course_id', label: 'Course', type: 'select', options: 'courses', required: true },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      name: form.name.trim(),
      code: form.code.trim() || null,
      course_id: form.course_id,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      status: 'upcoming'
    }),
    update: (form) => ({
      name: form.name.trim(),
      code: form.code.trim() || null,
      course_id: form.course_id,
      start_date: form.start_date || null,
      end_date: form.end_date || null
    })
  }
};

const emptyForm = (config) => Object.fromEntries((config.fields || []).map((field) => [field.name, field.type === 'number' ? '1' : '']));

function readPath(item, key) {
  return key.split('.').reduce((value, part) => value?.[part], item);
}

function cellText(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (key.endsWith('_date')) return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN');
  if (typeof value === 'number') return value.toLocaleString('en-IN');
  return String(value).replaceAll('_', ' ');
}

export default function AcademicSetupPanel({ instituteId, userId }) {
  const [activeType, setActiveType] = useState('courses');
  const [records, setRecords] = useState([]);
  const [options, setOptions] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm(CONFIG.courses));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const config = CONFIG[activeType];

  const loadOptions = useCallback(async () => {
    const next = {};
    const { data: courses, error: courseError } = await supabase.from('courses')
      .select('id,name,code').eq('institute_id', instituteId).order('name').limit(500);
    if (courseError) setError(courseError.message);
    next.courses = courses || [];

    const { data: subjects, error: subjectError } = await supabase.from('subjects')
      .select('id,name,code,course_id,course:courses(name)').eq('institute_id', instituteId).order('name').limit(1000);
    if (subjectError) setError(subjectError.message);
    next.subjects = subjects || [];
    setOptions(next);
  }, [instituteId]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase.from(config.table)
      .select(config.select).eq('institute_id', instituteId)
      .order(config.order || 'created_at', { ascending: activeType === 'chapters' })
      .limit(1000);
    if (queryError) {
      setError(queryError.message);
      setRecords([]);
    } else {
      setRecords(data || []);
    }
    setLoading(false);
  }, [activeType, config, instituteId]);

  useEffect(() => {
    setForm(emptyForm(config));
    setFormOpen(false);
    setEditing(null);
    loadOptions();
    loadRecords();
  }, [activeType, config, loadOptions, loadRecords]);

  const optionItems = useMemo(() => options, [options]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(config));
    setFormOpen(true);
    setError('');
    setNotice('');
  }

  function openEdit(record) {
    const next = {};
    for (const field of config.fields) {
      const value = record[field.name];
      next[field.name] = value === null || value === undefined ? '' : String(value);
    }
    setEditing(record);
    setForm(next);
    setFormOpen(true);
    setError('');
    setNotice('');
  }

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const values = { instituteId, userId };
    let request = supabase.from(config.table);
    const result = editing
      ? await request.update(config.update(form)).eq('id', editing.id).eq('institute_id', instituteId).select(config.select).single()
      : await request.insert(config.payload(form, values)).select(config.select).single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setNotice(`${config.title.slice(0, -1)} ${editing ? 'updated' : 'saved'} successfully in Supabase.`);
    setEditing(null);
    setForm(emptyForm(config));
    setFormOpen(false);
    await loadRecords();
    await loadOptions();
    setSaving(false);
  }

  async function deleteRecord(record) {
    const label = activeType === 'chapters' ? record.title : record.name;
    if (!window.confirm(`Delete "${label}"? Linked records may be unlinked or removed according to database rules.`)) return;
    setBusyId(record.id);
    setError('');
    setNotice('');
    const { error: deleteError } = await supabase.from(config.table)
      .delete().eq('id', record.id).eq('institute_id', instituteId);
    if (deleteError) {
      setError(deleteError.message);
    } else {
      setRecords((current) => current.filter((item) => item.id !== record.id));
      setNotice(`${config.title.slice(0, -1)} deleted from Supabase.`);
      await loadOptions();
    }
    setBusyId('');
  }

  async function updateStatus(record, status) {
    if (!config.statusColumn || !config.statuses?.includes(status)) return;
    setBusyId(record.id);
    setError('');
    const { error: updateError } = await supabase.from(config.table)
      .update({ [config.statusColumn]: status })
      .eq('id', record.id).eq('institute_id', instituteId);
    if (updateError) setError(updateError.message);
    else {
      setRecords((current) => current.map((item) => item.id === record.id ? { ...item, [config.statusColumn]: status } : item));
      setNotice('Status updated in Supabase.');
    }
    setBusyId('');
  }

  return (
    <section className="panel db-records-panel academic-setup-panel">
      <div className="db-records-header">
        <div>
          <span className="eyebrow">INSTITUTE SETUP · ACADEMIC STRUCTURE</span>
          <h2>Academic Structure</h2>
          <p>Build the course, subject, chapter and batch structure used by lessons and student learning.</p>
        </div>
        <span className="academic-db-state">● Supabase live</span>
      </div>

      <div className="academic-tabs" role="tablist" aria-label="Academic structure">
        {Object.entries(CONFIG).map(([key, value]) => (
          <button key={key} type="button" role="tab" aria-selected={activeType === key}
            className={activeType === key ? 'academic-tab academic-tab-active' : 'academic-tab'}
            onClick={() => setActiveType(key)}>
            {value.title}
          </button>
        ))}
      </div>

      <div className="academic-section-heading">
        <div><h3>{config.title}</h3><p>{config.description}</p></div>
        <button className="button button-primary" type="button" onClick={formOpen ? () => setFormOpen(false) : openCreate}>
          {formOpen ? 'Close form' : `Add ${activeType.slice(0, -1)}`} <span>{formOpen ? '−' : '+'}</span>
        </button>
      </div>

      {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
      {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

      {formOpen && (
        <form className="academic-form" onSubmit={saveRecord}>
          {config.fields.map((field) => (
            <label className={field.wide ? 'academic-field-wide' : ''} key={field.name}>
              {field.label}
              {field.type === 'textarea' ? (
                <textarea rows={3} required={field.required || false} maxLength={field.maxLength}
                  value={form[field.name] || ''} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}/>
              ) : field.type === 'select' ? (
                <select required={field.required || false} value={form[field.name] || ''}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}>
                  <option value="">Select {field.label.toLowerCase()}</option>
                  {(optionItems[field.options] || []).map((option) => (
                    <option value={option.id} key={option.id}>
                      {field.options === 'subjects'
                        ? `${option.name} · ${option.course?.name || 'No course'}`
                        : `${option.name}${option.code ? ` · ${option.code}` : ''}`}
                    </option>
                  ))}
                </select>
              ) : (
                <input type={field.type || 'text'} required={field.required || false} maxLength={field.maxLength}
                  min={field.min} value={form[field.name] || ''}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}/>
              )}
            </label>
          ))}
          <div className="academic-form-actions">
            {editing && <span className="academic-edit-label">Editing: {activeType === 'chapters' ? editing.title : editing.name}</span>}
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Update record' : 'Save to database'}</button>
          </div>
        </form>
      )}

      <div className="db-records-toolbar">
        <span>{loading ? 'Loading…' : `${records.length} ${records.length === 1 ? 'record' : 'records'}`}</span>
        <button className="db-refresh-button" type="button" onClick={() => { loadRecords(); loadOptions(); }} disabled={loading}>Refresh records</button>
      </div>

      {loading ? <div className="db-empty-state">Loading academic records…</div> : records.length === 0 ? (
        <div className="db-empty-state">No {config.title.toLowerCase()} yet. Add the first record above.</div>
      ) : (
        <div className="db-table-wrap">
          <table className="db-table academic-table">
            <thead><tr>{config.columns.map(([label]) => <th key={label}>{label}</th>)}<th>Actions</th></tr></thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  {config.columns.map(([label, key]) => (
                    <td key={key}>
                      {key === config.statusColumn && config.statuses ? (
                        <select className="db-status-select" value={record[key] || ''} disabled={busyId === record.id}
                          onChange={(event) => updateStatus(record, event.target.value)}>
                          {config.statuses.map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
                        </select>
                      ) : cellText(readPath(record, key), key)}
                    </td>
                  ))}
                  <td><div className="academic-row-actions">
                    <button type="button" onClick={() => openEdit(record)} disabled={busyId === record.id}>Edit</button>
                    <button type="button" className="academic-delete-action" onClick={() => deleteRecord(record)} disabled={busyId === record.id}>Delete</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="academic-hint">All create, edit, delete and status actions run against this institute’s Supabase records. Database constraints and RLS are enforced on every request.</div>
    </section>
  );
}
