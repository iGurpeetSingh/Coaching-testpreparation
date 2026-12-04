import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const makeCode = (prefix) => {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const suffix = (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2))
    .replaceAll('-', '').slice(0, 6).toUpperCase();
  return `${prefix}-${date}-${suffix}`;
};

const toIso = (value) => value ? new Date(value).toISOString() : null;

const CONFIG = {
  students: {
    title: 'Students',
    description: 'Student profiles are read from and saved to this institute database.',
    table: 'students',
    select: 'id, enrollment_code, full_name, email, phone, grade_label, date_of_birth, user_id, status, created_at',
    order: 'created_at',
    columns: [
      ['Student', 'full_name'], ['Student ID', 'enrollment_code'], ['Grade / Class', 'grade_label'],
      ['Email', 'email'], ['Phone', 'phone'], ['Status', 'status']
    ],
    optionGroups: ['batches'],
    canInvite: true,
    statusColumn: 'status',
    statuses: ['active', 'inactive', 'graduated', 'withdrawn'],
    fields: [
      { name: 'full_name', label: 'Student full name', required: true, maxLength: 120 },
      { name: 'enrollment_code', label: 'Enrollment ID', maxLength: 40 },
      { name: 'grade_label', label: 'Grade / Class', maxLength: 60 },
      { name: 'email', label: 'Email', type: 'email', maxLength: 254 },
      { name: 'phone', label: 'Phone', maxLength: 30 },
      { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
      { name: 'batch_id', label: 'Assign to batch (optional)', type: 'select', options: 'batches' }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      full_name: form.full_name.trim(),
      enrollment_code: form.enrollment_code.trim() || null,
      grade_label: form.grade_label.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      date_of_birth: form.date_of_birth || null,
      status: 'active'
    })
  },
  admissions: {
    title: 'Admissions',
    description: 'Convert an enquiry into a student admission record. The linked enquiry stays attached to the student profile.',
    table: 'students',
    select: 'id, enrollment_code, full_name, grade_label, status, created_at, admission_enquiry_id, enquiry:enquiries(student_name,enquiry_code)',
    order: 'created_at',
    filterAdmissions: true,
    columns: [
      ['Student', 'full_name'], ['Enquiry', 'enquiry.enquiry_code'], ['Enrollment ID', 'enrollment_code'],
      ['Grade / Class', 'grade_label'], ['Status', 'status']
    ],
    statusColumn: 'status',
    statuses: ['active', 'inactive', 'graduated', 'withdrawn'],
    optionGroups: ['enquiries'],
    fields: [
      { name: 'admission_enquiry_id', label: 'Convert from enquiry', type: 'select', options: 'enquiries', required: true },
      { name: 'full_name', label: 'Student full name', required: true, maxLength: 120 },
      { name: 'enrollment_code', label: 'Enrollment ID', maxLength: 40 },
      { name: 'grade_label', label: 'Grade / Class', maxLength: 60 },
      { name: 'email', label: 'Student email', type: 'email', maxLength: 254 },
      { name: 'phone', label: 'Student phone', maxLength: 30 }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      admission_enquiry_id: form.admission_enquiry_id,
      full_name: form.full_name.trim(),
      enrollment_code: form.enrollment_code.trim() || null,
      grade_label: form.grade_label.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      status: 'active'
    })
  },
  followups: {
    title: 'Follow-ups',
    description: 'Create and track calls, WhatsApp messages, meetings and next actions for real enquiries.',
    table: 'followups',
    select: 'id, due_at, channel, status, notes, outcome, enquiry:enquiries(student_name,enquiry_code)',
    order: 'due_at',
    columns: [['Enquiry', 'enquiry.student_name'], ['Enquiry ID', 'enquiry.enquiry_code'], ['Due', 'due_at'], ['Channel', 'channel'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['pending', 'completed', 'missed', 'cancelled'],
    optionGroups: ['enquiries'],
    fields: [
      { name: 'enquiry_id', label: 'Enquiry', type: 'select', options: 'enquiries', required: true },
      { name: 'due_at', label: 'Follow-up date and time', type: 'datetime-local', required: true },
      { name: 'channel', label: 'Contact method', type: 'select', required: true, options: [
        { value: 'call', label: 'Phone call' }, { value: 'whatsapp', label: 'WhatsApp' },
        { value: 'email', label: 'Email' }, { value: 'meeting', label: 'Meeting' }, { value: 'other', label: 'Other' }
      ] },
      { name: 'notes', label: 'Notes', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      enquiry_id: form.enquiry_id,
      assigned_to: ctx.userId,
      created_by: ctx.userId,
      due_at: toIso(form.due_at),
      channel: form.channel,
      notes: form.notes.trim() || null,
      status: 'pending'
    })
  },
  counselling: {
    title: 'Counselling sessions',
    description: 'Schedule counselling against an enquiry and record the session outcome.',
    table: 'counselling_sessions',
    select: 'id, starts_at, ends_at, status, notes, feedback, enquiry:enquiries(student_name,enquiry_code)',
    order: 'starts_at',
    columns: [['Student / Prospect', 'enquiry.student_name'], ['Enquiry ID', 'enquiry.enquiry_code'], ['Starts', 'starts_at'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['scheduled', 'completed', 'cancelled', 'rescheduled', 'no_show'],
    optionGroups: ['enquiries'],
    fields: [
      { name: 'enquiry_id', label: 'Enquiry', type: 'select', options: 'enquiries', required: true },
      { name: 'starts_at', label: 'Start date and time', type: 'datetime-local', required: true },
      { name: 'ends_at', label: 'End date and time', type: 'datetime-local' },
      { name: 'notes', label: 'Session notes', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      enquiry_id: form.enquiry_id,
      counsellor_id: ctx.userId,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      status: 'scheduled',
      notes: form.notes.trim() || null
    })
  },
  demos: {
    title: 'Demo classes',
    description: 'Schedule a prospect for a demo class and optionally link an existing batch.',
    table: 'demo_sessions',
    select: 'id, starts_at, ends_at, status, feedback, enquiry:enquiries(student_name,enquiry_code), batch:batches(name,code)',
    order: 'starts_at',
    columns: [['Student / Prospect', 'enquiry.student_name'], ['Enquiry ID', 'enquiry.enquiry_code'], ['Batch', 'batch.name'], ['Starts', 'starts_at'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['scheduled', 'attended', 'cancelled', 'rescheduled', 'no_show'],
    optionGroups: ['enquiries', 'batches'],
    fields: [
      { name: 'enquiry_id', label: 'Enquiry', type: 'select', options: 'enquiries', required: true },
      { name: 'batch_id', label: 'Demo batch (optional)', type: 'select', options: 'batches' },
      { name: 'starts_at', label: 'Start date and time', type: 'datetime-local', required: true },
      { name: 'ends_at', label: 'End date and time', type: 'datetime-local' },
      { name: 'feedback', label: 'Initial notes', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      enquiry_id: form.enquiry_id,
      batch_id: form.batch_id || null,
      teacher_id: null,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      status: 'scheduled',
      feedback: form.feedback.trim() || null
    })
  },
  applications: {
    title: 'Applications',
    description: 'Create an application linked to an enquiry and track its review status.',
    table: 'applications',
    select: 'id, application_code, status, submitted_at, review_notes, enquiry:enquiries(student_name,enquiry_code), course:courses(name)',
    order: 'created_at',
    columns: [['Application ID', 'application_code'], ['Student / Prospect', 'enquiry.student_name'], ['Course', 'course.name'], ['Submitted', 'submitted_at'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn'],
    optionGroups: ['enquiries', 'courses'],
    fields: [
      { name: 'enquiry_id', label: 'Enquiry', type: 'select', options: 'enquiries', required: true },
      { name: 'course_id', label: 'Course', type: 'select', options: 'courses' },
      { name: 'status', label: 'Initial status', type: 'select', options: [
        { value: 'draft', label: 'Draft' }, { value: 'submitted', label: 'Submitted' }
      ], required: true },
      { name: 'review_notes', label: 'Application notes', type: 'textarea', wide: true }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      enquiry_id: form.enquiry_id,
      course_id: form.course_id || null,
      application_code: makeCode('APP'),
      status: form.status,
      academic_details: {},
      submitted_at: form.status === 'submitted' ? new Date().toISOString() : null,
      review_notes: form.review_notes.trim() || null
    })
  },
  courses: {
    title: 'Courses',
    description: 'Maintain the academic course catalogue used by enquiries, batches and fee plans.',
    table: 'courses',
    select: 'id, name, code, course_level, duration_label, status, created_at',
    order: 'created_at',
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
    })
  },
  batches: {
    title: 'Batches',
    description: 'Create batches and link them to courses for admissions and teaching operations.',
    table: 'batches',
    select: 'id, name, code, start_date, end_date, status, course:courses(name,code)',
    order: 'created_at',
    columns: [['Batch', 'name'], ['Code', 'code'], ['Course', 'course.name'], ['Start', 'start_date'], ['End', 'end_date'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['active', 'upcoming', 'completed', 'archived'],
    optionGroups: ['courses'],
    fields: [
      { name: 'name', label: 'Batch name', required: true, maxLength: 120 },
      { name: 'code', label: 'Batch code', maxLength: 40 },
      { name: 'course_id', label: 'Course', type: 'select', options: 'courses' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      name: form.name.trim(),
      code: form.code.trim() || null,
      course_id: form.course_id || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      status: 'upcoming'
    })
  },
  feePlans: {
    title: 'Fee plans',
    description: 'Create fee plans with amounts and billing cycles for the institute.',
    table: 'fee_plans',
    select: 'id, name, amount, currency, billing_period, is_active, course:courses(name)',
    order: 'created_at',
    columns: [['Fee plan', 'name'], ['Course', 'course.name'], ['Amount', 'amount'], ['Billing cycle', 'billing_period'], ['Active', 'is_active']],
    optionGroups: ['courses'],
    fields: [
      { name: 'name', label: 'Fee plan name', required: true, maxLength: 120 },
      { name: 'course_id', label: 'Course', type: 'select', options: 'courses' },
      { name: 'amount', label: 'Amount (INR)', type: 'number', required: true, min: 0 },
      { name: 'billing_period', label: 'Billing cycle', type: 'select', required: true, options: [
        { value: 'one_time', label: 'One time' }, { value: 'monthly', label: 'Monthly' },
        { value: 'quarterly', label: 'Quarterly' }, { value: 'yearly', label: 'Yearly' }
      ] }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      name: form.name.trim(),
      course_id: form.course_id || null,
      amount: Number(form.amount),
      currency: 'INR',
      billing_period: form.billing_period,
      is_active: true
    })
  },
  invoices: {
    title: 'Invoices',
    description: 'Create fee invoices for admitted students and track payment status.',
    table: 'invoices',
    select: 'id, invoice_code, amount, amount_paid, due_at, status, student:students(full_name,enrollment_code)',
    order: 'created_at',
    columns: [['Invoice', 'invoice_code'], ['Student', 'student.full_name'], ['Amount', 'amount'], ['Paid', 'amount_paid'], ['Due', 'due_at'], ['Status', 'status']],
    statusColumn: 'status',
    statuses: ['pending', 'part_paid', 'paid', 'overdue', 'cancelled'],
    optionGroups: ['students', 'feePlans'],
    fields: [
      { name: 'student_id', label: 'Student', type: 'select', options: 'students', required: true },
      { name: 'fee_plan_id', label: 'Fee plan (optional)', type: 'select', options: 'feePlans' },
      { name: 'amount', label: 'Invoice amount (INR)', type: 'number', required: true, min: 0 },
      { name: 'due_at', label: 'Due date', type: 'date' }
    ],
    payload: (form, ctx) => ({
      institute_id: ctx.instituteId,
      student_id: form.student_id,
      fee_plan_id: form.fee_plan_id || null,
      invoice_code: makeCode('INV'),
      amount: Number(form.amount),
      amount_paid: 0,
      currency: 'INR',
      due_at: form.due_at || null,
      status: 'pending'
    })
  },
  notifications: {
    title: 'Notifications',
    description: 'Your notifications are read from the signed-in user inbox. Open items can be marked as read.',
    table: 'notifications',
    select: 'id, title, body, category, action_url, read_at, created_at',
    order: 'created_at',
    canCreate: false,
    readAt: true,
    readOnlyNote: 'Notifications are personal to this signed-in account. Use Mark as read to update the notification record.',
    columns: [['Notification', 'title'], ['Details', 'body'], ['Category', 'category'], ['Created', 'created_at'], ['Read', 'read_at']]
  },
  lessons: {
    title: 'Lessons',
    description: 'Lesson records are loaded live. Creating a lesson requires an active Teacher account and teacher membership in this institute.',
    table: 'lessons',
    select: 'id, title, starts_at, duration_minutes, status, description',
    order: 'starts_at',
    canCreate: false,
    columns: [['Lesson', 'title'], ['Starts', 'starts_at'], ['Duration (min)', 'duration_minutes'], ['Status', 'status']]
  },
  schedule: {
    title: 'Teaching schedule',
    description: 'The timetable is loaded from institute lesson records. Creating lessons requires an active Teacher account and teacher membership.',
    table: 'lessons',
    select: 'id, title, starts_at, duration_minutes, status, description',
    order: 'starts_at',
    canCreate: false,
    columns: [['Lesson', 'title'], ['Starts', 'starts_at'], ['Duration (min)', 'duration_minutes'], ['Status', 'status']]
  },
  homework: {
    title: 'Homework',
    description: 'Homework records are loaded live. Creating assignments requires an active Teacher account and teacher membership in this institute.',
    table: 'homework',
    select: 'id, title, due_at, instructions, created_at',
    order: 'due_at',
    canCreate: false,
    columns: [['Assignment', 'title'], ['Due', 'due_at'], ['Instructions', 'instructions']]
  }
};

function fieldDefault(field) {
  return field.type === 'select' ? '' : '';
}

function readPath(record, path) {
  return path.split('.').reduce((value, key) => value?.[key], record);
}

function formatCell(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (key.endsWith('_at')) return new Date(value).toLocaleString('en-IN');
  if (key.endsWith('_date')) return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-IN');
  return String(value).replaceAll('_', ' ');
}

export default function DataWorkspacePanel({ type, instituteId, userId }) {
  const config = CONFIG[type];
  const initialForm = useMemo(() => Object.fromEntries((config?.fields || []).map((field) => [field.name, fieldDefault(field)])), [config]);
  const [records, setRecords] = useState([]);
  const [options, setOptions] = useState({});
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [changingId, setChangingId] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteStudentName, setInviteStudentName] = useState('');

  const loadRecords = useCallback(async () => {
    if (!config) return;
    setLoading(true);
    setError('');
    let query = supabase.from(config.table).select(config.select).eq('institute_id', instituteId);
    if (config.filterAdmissions) query = query.not('admission_enquiry_id', 'is', null);
    if (config.order) query = query.order(config.order, { ascending: type === 'followups' || type === 'counselling' || type === 'demos' || type === 'lessons' || type === 'homework' });
    const { data, error: loadError } = await query.limit(200);
    if (loadError) {
      setError(loadError.message);
      setRecords([]);
    } else {
      setRecords(data || []);
    }
    setLoading(false);
  }, [config, instituteId, type]);

  const loadOptions = useCallback(async () => {
    if (!config?.optionGroups?.length) return;
    const next = {};
    for (const group of config.optionGroups) {
      if (group === 'enquiries') {
        const { data, error: optionError } = await supabase.from('enquiries')
          .select('id,enquiry_code,student_name').eq('institute_id', instituteId)
          .order('created_at', { ascending: false }).limit(200);
        if (optionError) setError(optionError.message);
        next.enquiries = data || [];
      }
      if (group === 'courses') {
        const { data, error: optionError } = await supabase.from('courses')
          .select('id,name,code').eq('institute_id', instituteId)
          .eq('status', 'active').order('name').limit(200);
        if (optionError) setError(optionError.message);
        next.courses = data || [];
      }
      if (group === 'batches') {
        const { data, error: optionError } = await supabase.from('batches')
          .select('id,name,code').eq('institute_id', instituteId)
          .in('status', ['active', 'upcoming']).order('name').limit(200);
        if (optionError) setError(optionError.message);
        next.batches = data || [];
      }
      if (group === 'students') {
        const { data, error: optionError } = await supabase.from('students')
          .select('id,full_name,enrollment_code').eq('institute_id', instituteId)
          .order('full_name').limit(200);
        if (optionError) setError(optionError.message);
        next.students = data || [];
      }
      if (group === 'feePlans') {
        const { data, error: optionError } = await supabase.from('fee_plans')
          .select('id,name,amount').eq('institute_id', instituteId)
          .eq('is_active', true).order('name').limit(200);
        if (optionError) setError(optionError.message);
        next.feePlans = data || [];
      }
    }
    setOptions(next);
  }, [config, instituteId]);

  useEffect(() => {
    loadRecords();
    loadOptions();
  }, [loadRecords, loadOptions]);

  async function handleCreate(event) {
    event.preventDefault();
    if (!config?.payload) return;
    setSaving(true);
    setError('');
    setNotice('');
    const payload = config.payload(form, { instituteId, userId });
    const { data, error: saveError } = await supabase.from(config.table)
      .insert(payload).select(config.select).single();
    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }
    if (type === 'students' && form.batch_id) {
      const { error: assignmentError } = await supabase.from('batch_students').insert({
        institute_id: instituteId,
        batch_id: form.batch_id,
        student_id: data.id,
        status: 'active'
      });
      if (assignmentError) {
        setRecords((current) => [data, ...current]);
        setError(`Student profile was saved, but batch assignment failed: ${assignmentError.message}`);
        setForm(initialForm);
        setShowForm(false);
        setSaving(false);
        await loadOptions();
        return;
      }
    }

    setRecords((current) => [...current, data].sort((a, b) => {
      const aDate = a[config.order] ? new Date(a[config.order]).getTime() : 0;
      const bDate = b[config.order] ? new Date(b[config.order]).getTime() : 0;
      return type === 'followups' || type === 'counselling' || type === 'demos' ? aDate - bDate : bDate - aDate;
    }));
    setForm(initialForm);
    setShowForm(false);
    setNotice(type === 'students'
      ? 'Student profile saved in Supabase. Generate a one-time invite code to let the student create a login.'
      : `${config.title.replace(/s$/, '')} saved successfully in Supabase.`);
    setSaving(false);
    await loadOptions();
  }

  async function createStudentInvite(record) {
    setError('');
    setNotice('');
    setInviteCode('');
    setInviteStudentName(record.full_name);
    const { data, error: inviteError } = await supabase.rpc('create_student_invite', {
      _student_id: record.id,
      _expires_in_hours: 168
    });
    if (inviteError) {
      setError(inviteError.message);
      return;
    }
    setInviteCode(data);
    setNotice('One-time student invitation created. Share this code privately with the invited student. It expires in 7 days.');
  }

  async function copyInviteCode() {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setNotice('Invitation code copied.');
    } catch {
      setError('Clipboard access is unavailable. Select and copy the invitation code manually.');
    }
  }

  async function handleMarkRead(record) {
    if (!config?.readAt || record.read_at) return;
    setChangingId(record.id);
    setError('');
    const { error: updateError } = await supabase.from(config.table)
      .update({ read_at: new Date().toISOString() })
      .eq('id', record.id)
      .eq('user_id', userId)
      .eq('institute_id', instituteId);
    if (updateError) {
      setError(updateError.message);
    } else {
      setRecords((current) => current.map((item) => item.id === record.id ? { ...item, read_at: new Date().toISOString() } : item));
      setNotice('Notification marked as read.');
    }
    setChangingId('');
  }

  async function handleStatusChange(record, nextStatus) {
    if (!config?.statusColumn || !config?.statuses?.includes(nextStatus)) return;
    setChangingId(record.id);
    setError('');
    const { error: updateError } = await supabase.from(config.table)
      .update({ [config.statusColumn]: nextStatus })
      .eq('id', record.id)
      .eq('institute_id', instituteId);
    if (updateError) {
      setError(updateError.message);
    } else {
      setRecords((current) => current.map((item) => item.id === record.id ? { ...item, [config.statusColumn]: nextStatus } : item));
      setNotice('Record status updated in Supabase.');
    }
    setChangingId('');
  }

  if (!config) return null;

  const isReadOnly = config.canCreate === false || !config.fields?.length;

  return (
    <section className="panel db-records-panel">
      <div className="db-records-header">
        <div>
          <span className="eyebrow">LIVE DATABASE · {config.table.toUpperCase()}</span>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>
        {!isReadOnly && (
          <button className="button button-primary" type="button" onClick={() => { setShowForm((value) => !value); setError(''); setNotice(''); }}>
            {showForm ? 'Close form' : `Add ${type === 'students' ? 'student' : type === 'admissions' ? 'admission' : type === 'followups' ? 'follow-up' : type === 'counselling' ? 'session' : type === 'demos' ? 'demo' : type === 'applications' ? 'application' : type === 'feePlans' ? 'fee plan' : type === 'invoices' ? 'invoice' : type === 'batches' ? 'batch' : 'course'}`} <span>{showForm ? '−' : '+'}</span>
          </button>
        )}
      </div>

      {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
      {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
      {inviteCode && (
        <div className="student-invite-card">
          <b>Invite for {inviteStudentName}</b>
          <p>Ask the student to choose Create Account, use the invited email address and enter this code.</p>
          <code>{inviteCode}</code>
          <button type="button" className="button button-soft" onClick={copyInviteCode}>Copy invitation code</button>
        </div>
      )}

      {showForm && (
        <form className="db-enquiry-form" onSubmit={handleCreate}>
          {config.fields.map((field) => (
            <label className={field.wide ? 'db-enquiry-wide' : ''} key={field.name}>
              {field.label}
              {field.type === 'textarea' ? (
                <textarea rows={3} value={form[field.name] || ''} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} placeholder={field.placeholder || field.label} required={field.required || false} />
              ) : field.type === 'select' ? (
                <select value={form[field.name] || ''} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} required={field.required || false}>
                  <option value="">— Select —</option>
                  {(Array.isArray(field.options) ? field.options : (options[field.options] || []).map((item) => ({
                    value: item.id,
                    label: field.options === 'enquiries' ? `${item.student_name} · ${item.enquiry_code}` :
                      field.options === 'students' ? `${item.full_name}${item.enrollment_code ? ` · ${item.enrollment_code}` : ''}` :
                      field.options === 'feePlans' ? `${item.name} · ₹${item.amount}` :
                      `${item.name}${item.code ? ` · ${item.code}` : ''}`
                  }))).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              ) : (
                <input
                  type={field.type || 'text'}
                  value={form[field.name] || ''}
                  onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                  required={field.required || false}
                  maxLength={field.maxLength}
                  min={field.min}
                  step={field.type === 'number' ? '0.01' : undefined}
                  placeholder={field.placeholder || field.label}
                />
              )}
            </label>
          ))}
          <div className="db-enquiry-actions">
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save to database'}</button>
          </div>
        </form>
      )}

      <div className="db-records-toolbar">
        <span>{loading ? 'Loading…' : `${records.length} ${records.length === 1 ? 'record' : 'records'}`}</span>
        <button type="button" className="db-refresh-button" onClick={() => { loadRecords(); loadOptions(); }} disabled={loading}>Refresh records</button>
      </div>

      {loading ? (
        <div className="db-empty-state">Loading records from Supabase…</div>
      ) : records.length === 0 ? (
        <div className="db-empty-state">No records found. Use the Add button to create the first record.</div>
      ) : (
        <div className="db-table-wrap">
          <table className="db-table">
            <thead><tr>{config.columns.map(([label]) => <th key={label}>{label}</th>)}{(config.readAt || config.canInvite) && <th>Action</th>}</tr></thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  {config.columns.map(([label, key]) => (
                    <td key={key}>
                      {key === config.statusColumn && config.statuses ? (
                        <select className="db-status-select" value={record[key] || ''} disabled={changingId === record.id} onChange={(event) => handleStatusChange(record, event.target.value)}>
                          {config.statuses.map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
                        </select>
                      ) : formatCell(readPath(record, key), key)}
                    </td>
                  ))}
                  {config.readAt && <td>{record.read_at ? 'Read' : <button type="button" className="db-refresh-button" disabled={changingId === record.id} onClick={() => handleMarkRead(record)}>Mark as read</button>}</td>}
                  {config.canInvite && <td>{record.user_id ? <span className="db-status-tag">Login linked</span> : <button type="button" className="db-refresh-button" onClick={() => createStudentInvite(record)}>Generate invite</button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isReadOnly && <div className="db-role-note">{config.readOnlyNote || 'This list is connected to Supabase. Creating or changing these records requires the appropriate Teacher account and institute membership.'}</div>}
    </section>
  );
}
