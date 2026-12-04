import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import LessonReader from './LessonReader.jsx';

export default function StudentLearningPortal({ user, institute }) {
  const [student, setStudent] = useState(null);
  const [batches, setBatches] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [progress, setProgress] = useState({});
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState('step_by_step');
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [aiError, setAiError] = useState('');

  const loadLearning = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: studentRow, error: studentError } = await supabase.from('students')
      .select('id,full_name,enrollment_code,grade_label,institute_id')
      .eq('user_id', user.id).eq('institute_id', institute.id).maybeSingle();
    if (studentError) {
      setError(studentError.message);
      setLoading(false);
      return;
    }
    if (!studentRow) {
      setStudent(null);
      setBatches([]);
      setLessons([]);
      setLoading(false);
      return;
    }
    setStudent(studentRow);

    const { data: batchRows, error: batchError } = await supabase.from('batch_students')
      .select('id,batch_id,status,batch:batches(id,name,code,course:courses(id,name))')
      .eq('student_id', studentRow.id).eq('institute_id', institute.id).eq('status', 'active');
    if (batchError) setError(batchError.message);
    const activeBatches = (batchRows || []).filter((row) => row.batch).map((row) => row.batch);
    setBatches(activeBatches);

    const batchIds = activeBatches.map((item) => item.id);
    if (!batchIds.length) {
      setLessons([]);
      setProgress({});
      setLoading(false);
      return;
    }

    const [{ data: lessonRows, error: lessonError }, { data: progressRows, error: progressError }] = await Promise.all([
      supabase.from('lessons')
        .select('id,title,description,content_markdown,video_url,duration_minutes,starts_at,subject_id,chapter_id,batch_id,subject:subjects(name),chapter:chapters(title),batch:batches(name)')
        .eq('institute_id', institute.id).eq('is_published', true).in('batch_id', batchIds)
        .order('starts_at', { ascending: true, nullsFirst: false }).limit(500),
      supabase.from('lesson_progress')
        .select('lesson_id,status,progress_percent,last_paragraph,completed_at')
        .eq('student_id', studentRow.id).eq('institute_id', institute.id)
    ]);
    if (lessonError) setError(lessonError.message);
    if (progressError) setError((current) => current || progressError.message);
    setLessons(lessonRows || []);
    setProgress(Object.fromEntries((progressRows || []).map((row) => [row.lesson_id, row])));
    setLoading(false);
  }, [institute.id, user.id]);

  useEffect(() => { loadLearning(); }, [loadLearning]);

  const groupedLessons = useMemo(() => {
    const groups = new Map();
    for (const batch of batches) groups.set(batch.id, { batch, lessons: [] });
    for (const lesson of lessons) {
      if (!groups.has(lesson.batch_id)) groups.set(lesson.batch_id, { batch: lesson.batch || { name: 'Course lessons' }, lessons: [] });
      groups.get(lesson.batch_id).lessons.push(lesson);
    }
    return [...groups.values()];
  }, [batches, lessons]);

  async function saveProgress(lesson, percent, paragraph) {
    if (!student) return;
    const completed = percent >= 100;
    const row = {
      institute_id: institute.id,
      lesson_id: lesson.id,
      student_id: student.id,
      status: completed ? 'completed' : 'in_progress',
      progress_percent: Math.max(0, Math.min(100, percent)),
      last_paragraph: Math.max(0, paragraph),
      started_at: new Date().toISOString(),
      completed_at: completed ? new Date().toISOString() : null,
      updated_at: new Date().toISOString()
    };
    const { error: saveError } = await supabase.from('lesson_progress')
      .upsert(row, { onConflict: 'lesson_id,student_id' });
    if (!saveError) {
      setProgress((current) => ({ ...current, [lesson.id]: {
        lesson_id: lesson.id, status: row.status, progress_percent: row.progress_percent,
        last_paragraph: row.last_paragraph, completed_at: row.completed_at
      }}));
    } else {
      setError(saveError.message);
    }
  }

  async function askAI(event) {
    event.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAiError('');
    setAnswer('');
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData?.session?.access_token) throw new Error('Your login session has expired. Sign in again.');
      const response = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionData.session.access_token}`
        },
        body: JSON.stringify({
          question: question.trim(),
          mode,
          lessonId: selectedLesson?.id || null,
          conversationId: conversationId || null
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `AI service failed (HTTP ${response.status}).`);
      setAnswer(result.answer || 'The AI service returned an empty answer.');
      if (result.conversationId) setConversationId(result.conversationId);
      setQuestion('');
    } catch (askError) {
      setAiError(askError.message || 'Could not contact the AI tutor.');
    } finally {
      setAsking(false);
    }
  }

  if (loading) {
    return <main className="auth-shell"><section className="auth-card db-gate-card"><div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>STUDENT LEARNING</small></div></div><h1>Opening your courses…</h1><p>Loading your active batches, published lessons and learning progress.</p></section></main>;
  }

  if (!student) {
    return (
      <main className="auth-shell"><section className="auth-card db-gate-card">
        <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>STUDENT LEARNING</small></div></div>
        <div className="auth-badge"><i/> STUDENT ACCOUNT</div>
        <h1>Student profile not linked</h1>
        <p className="auth-subtitle">This login has a Student role, but a student profile could not be found in this institute. Ask your institute administrator to review the invitation.</p>
        {error && <div className="auth-alert auth-alert-error">{error}</div>}
        <button className="auth-submit" type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
      </section></main>
    );
  }

  return (
    <main className="student-learning-shell">
      <header className="student-learning-header">
        <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>STUDENT LEARNING</small></div></div>
        <div className="student-learning-user"><span>{student.full_name}</span><small>{student.grade_label || student.enrollment_code || user.email}</small><button type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button></div>
      </header>

      <div className="student-learning-content">
        <section className="student-welcome">
          <span className="eyebrow">YOUR LEARNING SPACE</span>
          <h1>Keep learning, {student.full_name.split(' ')[0]}.</h1>
          <p>Open your published lessons, listen line by line and ask your AI tutor when something is unclear.</p>
          <div className="student-learning-stats">
            <div><b>{batches.length}</b><span>Active batches</span></div>
            <div><b>{lessons.length}</b><span>Published lessons</span></div>
            <div><b>{Object.values(progress).filter((item) => item.status === 'completed').length}</b><span>Completed lessons</span></div>
          </div>
        </section>

        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        <div className="student-learning-grid">
          <section className="student-course-list">
            <div className="student-section-heading"><div><h2>My courses & lessons</h2><p>Only lessons published to your active batches are shown.</p></div><button className="db-refresh-button" onClick={loadLearning}>Refresh</button></div>
            {!groupedLessons.length ? (
              <div className="db-empty-state">No published lessons have been assigned to your account yet. Your institute teacher must add you to a batch and publish lessons for that batch.</div>
            ) : groupedLessons.map(({ batch, lessons: batchLessons }) => (
              <div className="student-batch-card" key={batch.id}>
                <div className="student-batch-title"><div><span className="eyebrow">{batch.course?.name || 'COURSE'}</span><h3>{batch.name}</h3></div><span>{batchLessons.length} lessons</span></div>
                {batchLessons.map((lesson) => {
                  const state = progress[lesson.id];
                  return (
                    <button className="student-lesson-row" key={lesson.id} onClick={() => setSelectedLesson(lesson)}>
                      <span className="student-lesson-icon">▶</span>
                      <span className="student-lesson-copy"><b>{lesson.title}</b><small>{lesson.chapter?.title || lesson.subject?.name || 'Lesson'} · {lesson.duration_minutes || 0} min</small><i><span style={{ width: `${state?.progress_percent || 0}%` }}/></i></span>
                      <span className={state?.status === 'completed' ? 'student-progress-complete' : 'student-progress-state'}>{state?.status === 'completed' ? 'Completed' : state?.progress_percent ? `${state.progress_percent}%` : 'Start'}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </section>

          <aside className="student-ai-card">
            <span className="eyebrow">DOUBTDESK · AI TUTOR</span>
            <h2>What would you like help with?</h2>
            <p>Ask about the selected lesson or paste any question. Choose how the tutor should help.</p>
            {selectedLesson && <div className="student-ai-context">Lesson context: <b>{selectedLesson.title}</b></div>}
            <form onSubmit={askAI}>
              <label>Learning mode
                <select value={mode} onChange={(event) => setMode(event.target.value)}>
                  <option value="simple">Explain simply</option>
                  <option value="step_by_step">Step-by-step solution</option>
                  <option value="hint">Give me a hint</option>
                  <option value="mistake_check">Check my answer / find my mistake</option>
                  <option value="examples">Show examples</option>
                  <option value="revision">Quick revision</option>
                </select>
              </label>
              <textarea rows={5} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Type your question here…" required maxLength={4000}/>
              {aiError && <div className="auth-alert auth-alert-error" role="alert">{aiError}</div>}
              <button className="button button-primary" type="submit" disabled={asking || !question.trim()}>{asking ? 'Thinking…' : 'Ask AI tutor'} <span>→</span></button>
            </form>
            {answer && <div className="student-ai-answer"><b>AI explanation</b><div>{answer.split('\n').map((line, index) => <p key={index}>{line || ' '}</p>)}</div></div>}
            <p className="student-ai-note">AI answers are saved to your DoubtDesk history. Check important facts with your teacher or textbook.</p>
          </aside>
        </div>

        {selectedLesson && (
          <LessonReader
            lesson={selectedLesson}
            initialProgress={progress[selectedLesson.id]?.last_paragraph || 0}
            onProgress={(percent, paragraph) => saveProgress(selectedLesson, percent, paragraph)}
            onClose={() => setSelectedLesson(null)}
          />
        )}
      </div>
    </main>
  );
}
