import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import LessonReader from './LessonReader.jsx';

const blank = {
  course_id: '', subject_id: '', chapter_id: '', batch_id: '',
  title: '', description: '', content_markdown: '', video_url: '',
  duration_minutes: '45', starts_at: '', is_published: false
};

function localDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function LessonsWorkspace({ instituteId, userId }) {
  const [records, setRecords] = useState([]);
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [readerLesson, setReaderLesson] = useState(null);
  const [teacherReady, setTeacherReady] = useState(false);
  const [checkingTeacher, setCheckingTeacher] = useState(true);
  const [activatingTeacher, setActivatingTeacher] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const availableSubjects = useMemo(
    () => subjects.filter((item) => !form.course_id || item.course_id === form.course_id),
    [subjects, form.course_id]
  );
  const availableBatches = useMemo(
    () => batches.filter((item) => !form.course_id || item.course_id === form.course_id),
    [batches, form.course_id]
  );
  const availableChapters = useMemo(
    () => chapters.filter((item) => !form.subject_id || item.subject_id === form.subject_id),
    [chapters, form.subject_id]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    const [
      lessonsResult, coursesResult, subjectsResult, chaptersResult, batchesResult, membershipsResult
    ] = await Promise.all([
      supabase.from('lessons')
        .select('id,title,description,content_markdown,video_url,duration_minutes,starts_at,status,is_published,published_at,course_id:subjects(course_id),subject_id,chapter_id,batch_id,subject:subjects(name),chapter:chapters(title),batch:batches(name)')
        .eq('institute_id', instituteId).order('created_at', { ascending: false }).limit(300),
      supabase.from('courses').select('id,name,code').eq('institute_id', instituteId).eq('status', 'active').order('name'),
      supabase.from('subjects').select('id,name,code,course_id').eq('institute_id', instituteId).order('name'),
      supabase.from('chapters').select('id,title,subject_id,sequence_no').eq('institute_id', instituteId).order('sequence_no'),
      supabase.from('batches').select('id,name,code,course_id,status').eq('institute_id', instituteId).in('status', ['active','upcoming']).order('name'),
      supabase.from('institute_memberships').select('role_code').eq('institute_id', instituteId).eq('user_id', userId).eq('membership_status', 'active')
    ]);

    const firstError = [lessonsResult,coursesResult,subjectsResult,chaptersResult,batchesResult,membershipsResult].find((item) => item.error)?.error;
    if (firstError) setError(firstError.message);
    setRecords(lessonsResult.data || []);
    setCourses(coursesResult.data || []);
    setSubjects(subjectsResult.data || []);
    setChapters(chaptersResult.data || []);
    setBatches(batchesResult.data || []);
    const roles = (membershipsResult.data || []).map((item) => item.role_code);
    setTeacherReady(roles.includes('teacher'));
    setCheckingTeacher(false);
    setLoading(false);
  }, [instituteId, userId]);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function activateTeacher() {
    setActivatingTeacher(true);
    setError('');
    const { error: activateError } = await supabase.rpc('activate_self_as_teacher', { _institute_id: instituteId });
    if (activateError) setError(activateError.message);
    else {
      setTeacherReady(true);
      setNotice('Teacher profile activated for this account. You can now author and publish lessons.');
      await loadAll();
    }
    setActivatingTeacher(false);
  }

  function openCreate() {
    setEditing(null);
    setForm(blank);
    setShowForm(true);
    setNotice('');
    setError('');
  }

  function openEdit(record) {
    setEditing(record);
    setForm({
      course_id: record.course_id || '',
      subject_id: record.subject_id || '',
      chapter_id: record.chapter_id || '',
      batch_id: record.batch_id || '',
      title: record.title || '',
      description: record.description || '',
      content_markdown: record.content_markdown || '',
      video_url: record.video_url || '',
      duration_minutes: String(record.duration_minutes || 45),
      starts_at: localDate(record.starts_at),
      is_published: Boolean(record.is_published)
    });
    setShowForm(true);
    setNotice('');
    setError('');
  }

  function changeCourse(value) {
    const subject = subjects.find((item) => item.id === value);
    setForm((current) => ({ ...current, course_id: value, subject_id: '', chapter_id: '', batch_id: '' }));
  }

  function changeSubject(value) {
    setForm((current) => ({ ...current, subject_id: value, chapter_id: '' }));
  }

  async function saveLesson(event) {
    event.preventDefault();
    if (!teacherReady) {
      setError('Activate the Teacher profile for this account before saving lessons.');
      return;
    }
    if (form.is_published && !form.batch_id) {
      setError('Select a batch before publishing a lesson to students.');
      return;
    }
    const selectedChapter = chapters.find((item) => item.id === form.chapter_id);
    if (selectedChapter && selectedChapter.subject_id !== form.subject_id) {
      setError('The selected chapter does not belong to the selected subject.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      institute_id: instituteId,
      batch_id: form.batch_id || null,
      subject_id: form.subject_id || null,
      chapter_id: form.chapter_id || null,
      teacher_id: userId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      content_markdown: form.content_markdown.trim(),
      video_url: form.video_url.trim() || null,
      duration_minutes: Number(form.duration_minutes) || 45,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      status: 'planned',
      is_published: Boolean(form.is_published),
      published_at: form.is_published ? new Date().toISOString() : null
    };

    const result = editing
      ? await supabase.from('lessons').update(payload).eq('id', editing.id).eq('institute_id', instituteId)
        .select('id,title,description,content_markdown,video_url,duration_minutes,starts_at,status,is_published,published_at,subject_id,chapter_id,batch_id,subject:subjects(name),chapter:chapters(title),batch:batches(name)').single()
      : await supabase.from('lessons').insert(payload)
        .select('id,title,description,content_markdown,video_url,duration_minutes,starts_at,status,is_published,published_at,subject_id,chapter_id,batch_id,subject:subjects(name),chapter:chapters(title),batch:batches(name)').single();

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }
    setRecords((current) => editing
      ? current.map((item) => item.id === editing.id ? result.data : item)
      : [result.data, ...current]);
    setNotice(`Lesson ${editing ? 'updated' : 'saved'} successfully in Supabase.`);
    setEditing(null);
    setForm(blank);
    setShowForm(false);
    setSaving(false);
  }

  async function deleteLesson(record) {
    if (!window.confirm(`Delete lesson "${record.title}"? Student progress for this lesson will also be removed.`)) return;
    const { error: deleteError } = await supabase.from('lessons').delete()
      .eq('id', record.id).eq('institute_id', instituteId);
    if (deleteError) setError(deleteError.message);
    else {
      setRecords((current) => current.filter((item) => item.id !== record.id));
      setNotice('Lesson deleted from Supabase.');
    }
  }

  return (
    <section className="panel db-records-panel lessons-workspace">
      <div className="db-records-header">
        <div>
          <span className="eyebrow">TUTORDESK · LESSON AUTHORING</span>
          <h2>Lessons</h2>
          <p>Create chapter-based lessons, add readable content and publish them to a batch.</p>
        </div>
        {teacherReady
          ? <button type="button" className="button button-primary" onClick={openCreate}>Create lesson <span>+</span></button>
          : <button type="button" className="button button-primary" onClick={activateTeacher} disabled={checkingTeacher || activatingTeacher || loading}>
              {activatingTeacher ? 'Activating…' : checkingTeacher ? 'Checking role…' : 'Enable my Teacher profile'}
            </button>}
      </div>

      {!teacherReady && (
        <div className="auth-alert auth-alert-success" role="status">
          Your current user is an Institute Admin. Activate a Teacher profile on this same account to create and publish test lessons. This keeps the database's teacher permission checks enabled.
        </div>
      )}
      {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
      {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

      {showForm && (
        <form className="academic-form lesson-authoring-form" onSubmit={saveLesson}>
          <label>Course
            <select required value={form.course_id} onChange={(event) => changeCourse(event.target.value)}>
              <option value="">Select course</option>{courses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Subject
            <select required value={form.subject_id} onChange={(event) => changeSubject(event.target.value)} disabled={!form.course_id}>
              <option value="">Select subject</option>{availableSubjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Chapter
            <select required value={form.chapter_id} onChange={(event) => setForm((current) => ({ ...current, chapter_id: event.target.value }))} disabled={!form.subject_id}>
              <option value="">Select chapter</option>{availableChapters.map((item) => <option key={item.id} value={item.id}>{item.sequence_no}. {item.title}</option>)}
            </select>
          </label>
          <label>Batch (required for publishing)
            <select value={form.batch_id} onChange={(event) => setForm((current) => ({ ...current, batch_id: event.target.value }))} disabled={!form.course_id}>
              <option value="">Save as draft / no batch</option>{availableBatches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="academic-field-wide">Lesson title
            <input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} required maxLength={180} placeholder="e.g. Laws of Reflection"/>
          </label>
          <label className="academic-field-wide">Short description
            <textarea rows={2} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="What will the student learn?"/>
          </label>
          <label className="academic-field-wide">Lesson content (each paragraph becomes a reading line)
            <textarea className="lesson-content-input" rows={12} value={form.content_markdown} onChange={(event) => setForm((current) => ({ ...current, content_markdown: event.target.value }))} required placeholder={"Write the actual lesson content here.\n\nUse a blank line between paragraphs.\n\nThe student can read it on screen or listen with line highlighting."}/>
          </label>
          <label>Video URL (optional)
            <input type="url" value={form.video_url} onChange={(event) => setForm((current) => ({ ...current, video_url: event.target.value }))} placeholder="https://…"/>
          </label>
          <label>Duration (minutes)
            <input type="number" min="1" max="600" value={form.duration_minutes} onChange={(event) => setForm((current) => ({ ...current, duration_minutes: event.target.value }))} required/>
          </label>
          <label>Schedule (optional)
            <input type="datetime-local" value={form.starts_at} onChange={(event) => setForm((current) => ({ ...current, starts_at: event.target.value }))}/>
          </label>
          <label className="lesson-publish-toggle">
            <input type="checkbox" checked={form.is_published} onChange={(event) => setForm((current) => ({ ...current, is_published: event.target.checked }))}/>
            Publish to selected batch students
          </label>
          <div className="academic-form-actions academic-field-wide">
            <button type="button" className="button button-soft" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving lesson…' : editing ? 'Update lesson' : 'Save lesson'}</button>
          </div>
        </form>
      )}

      <div className="db-records-toolbar">
        <span>{loading ? 'Loading…' : `${records.length} lessons`}</span>
        <button className="db-refresh-button" type="button" onClick={loadAll} disabled={loading}>Refresh lessons</button>
      </div>

      {loading ? <div className="db-empty-state">Loading lessons…</div> : records.length === 0 ? (
        <div className="db-empty-state">No lessons created yet. Add Subjects and Chapters in Institute Setup, then create the first lesson.</div>
      ) : (
        <div className="db-table-wrap">
          <table className="db-table">
            <thead><tr><th>Lesson</th><th>Chapter</th><th>Batch</th><th>Visibility</th><th>Schedule</th><th>Actions</th></tr></thead>
            <tbody>{records.map((item) => (
              <tr key={item.id}>
                <td><b>{item.title}</b><small className="lesson-subtitle">{item.subject?.name || '—'}</small></td>
                <td>{item.chapter?.title || '—'}</td>
                <td>{item.batch?.name || '—'}</td>
                <td><span className={item.is_published ? 'lesson-published' : 'lesson-draft'}>{item.is_published ? 'Published' : 'Draft'}</span></td>
                <td>{item.starts_at ? new Date(item.starts_at).toLocaleString('en-IN') : '—'}</td>
                <td><div className="academic-row-actions">
                  <button type="button" onClick={() => setReaderLesson(item)}>Preview</button>
                  <button type="button" onClick={() => openEdit(item)}>Edit</button>
                  <button type="button" className="academic-delete-action" onClick={() => deleteLesson(item)}>Delete</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {readerLesson && <LessonReader lesson={readerLesson} onClose={() => setReaderLesson(null)}/>}
    </section>
  );
}
