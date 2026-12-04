import { useEffect, useMemo, useRef, useState } from 'react';

function cleanParagraph(value) {
  return value
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .trim();
}

export default function LessonReader({ lesson, onClose, onProgress, initialProgress = 0 }) {
  const paragraphs = useMemo(
    () => String(lesson.content_markdown || lesson.description || '')
      .split(/\n\s*\n|\n/)
      .map(cleanParagraph)
      .filter(Boolean),
    [lesson.content_markdown, lesson.description]
  );
  const [paragraphIndex, setParagraphIndex] = useState(initialProgress);
  const [speed, setSpeed] = useState(1);
  const [language, setLanguage] = useState('en-IN');
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const generation = useRef(0);
  const utteranceRef = useRef(null);

  useEffect(() => {
    return () => {
      generation.current += 1;
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported, lesson.id]);

  function stopSpeech() {
    generation.current += 1;
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }

  function speakFrom(index) {
    if (!supported || !paragraphs.length) return;
    window.speechSynthesis.cancel();
    const runId = ++generation.current;
    setParagraphIndex(index);
    setSpeaking(true);
    setPaused(false);

    const speakNext = (current) => {
      if (runId !== generation.current) return;
      if (current >= paragraphs.length) {
        setSpeaking(false);
        setPaused(false);
        onProgress?.(100, paragraphs.length - 1);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(paragraphs[current]);
      utterance.lang = language;
      utterance.rate = speed;
      utteranceRef.current = utterance;
      setParagraphIndex(current);
      onProgress?.(Math.round(((current + 1) / paragraphs.length) * 100), current);
      utterance.onend = () => speakNext(current + 1);
      utterance.onerror = (event) => {
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setSpeaking(false);
          setPaused(false);
        }
      };
      window.speechSynthesis.speak(utterance);
    };

    speakNext(index);
  }

  function pauseSpeech() {
    if (!supported) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }

  return (
    <section className="lesson-reader">
      <div className="lesson-reader-top">
        <div>
          <span className="eyebrow">LESSON READER</span>
          <h2>{lesson.title}</h2>
          <p>{lesson.chapter?.title || lesson.subject?.name || 'Course lesson'}</p>
        </div>
        <button type="button" className="db-refresh-button" onClick={() => { stopSpeech(); onClose?.(); }}>Close reader</button>
      </div>

      {lesson.description && <p className="lesson-reader-description">{lesson.description}</p>}
      {lesson.video_url && (
        <a className="lesson-video-link" href={lesson.video_url} target="_blank" rel="noreferrer">
          Open lesson video in a new tab ↗
        </a>
      )}

      <div className="lesson-reader-controls">
        <button type="button" className="button button-primary" onClick={() => speaking ? stopSpeech() : speakFrom(paragraphIndex)} disabled={!supported || !paragraphs.length}>
          {speaking ? 'Stop reading' : '▶ Read aloud'}
        </button>
        <button type="button" className="button button-soft" onClick={pauseSpeech} disabled={!supported || !speaking}>
          {paused ? 'Resume' : 'Pause'}
        </button>
        <label>Voice language
          <select value={language} onChange={(event) => setLanguage(event.target.value)} disabled={speaking}>
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">Hindi</option>
            <option value="en-US">English (US)</option>
          </select>
        </label>
        <label>Speed
          <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} disabled={speaking}>
            <option value="0.75">0.75×</option>
            <option value="1">1×</option>
            <option value="1.25">1.25×</option>
            <option value="1.5">1.5×</option>
          </select>
        </label>
      </div>
      {!supported && <div className="auth-alert auth-alert-error">This browser does not support text-to-speech. Try a current version of Chrome or Edge.</div>}

      <div className="lesson-reader-body">
        {paragraphs.length ? paragraphs.map((paragraph, index) => (
          <p key={index} className={index === paragraphIndex && speaking ? 'lesson-paragraph lesson-paragraph-active' : 'lesson-paragraph'}
            onClick={() => setParagraphIndex(index)}>
            <span>{index + 1}</span>{paragraph}
          </p>
        )) : <div className="db-empty-state">No lesson text has been added yet.</div>}
      </div>
      <div className="lesson-reader-footer">
        <span>{paragraphs.length ? `Paragraph ${Math.min(paragraphIndex + 1, paragraphs.length)} of ${paragraphs.length}` : 'No text'}</span>
        <button type="button" className="db-refresh-button" onClick={() => speakFrom(Math.max(0, paragraphIndex - 1))} disabled={!supported || !paragraphs.length}>Read from selected line</button>
      </div>
    </section>
  );
}
