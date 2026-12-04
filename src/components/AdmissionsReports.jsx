import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export default function AdmissionsReports({ instituteId }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase.from('enquiries')
      .select('id,status,priority,source_detail,created_at')
      .eq('institute_id', instituteId);
    if (queryError) {
      setError(queryError.message);
      setRows([]);
    } else {
      setRows(data || []);
    }
    setLoading(false);
  }, [instituteId]);

  useEffect(() => { load(); }, [load]);

  const statuses = ['new','contacted','qualified','demo_test','application','offer','admitted','not_interested','lost','on_hold','disqualified'];
  const count = (status) => rows.filter((row) => row.status === status).length;
  const priorities = ['urgent','high','normal','low'];

  return (
    <section className="panel db-records-panel">
      <div className="db-records-header">
        <div><span className="eyebrow">ADMITCRM · LIVE REPORTING</span><h2>Enquiry reports</h2><p>Counts are calculated directly from the current institute’s enquiry records.</p></div>
        <button className="button button-primary" type="button" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh reports'}</button>
      </div>
      {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
      {loading ? <div className="db-empty-state">Loading report data…</div> : (
        <>
          <div className="db-report-kpis">
            <div><span>Total enquiries</span><b>{rows.length}</b></div>
            <div><span>Admitted</span><b>{count('admitted')}</b></div>
            <div><span>In progress</span><b>{count('contacted') + count('qualified') + count('demo_test') + count('application') + count('offer')}</b></div>
            <div><span>Lost / not interested</span><b>{count('lost') + count('not_interested')}</b></div>
          </div>
          <div className="db-report-grid">
            <div><h3>Enquiry pipeline</h3>{statuses.filter((status) => count(status) > 0).map((status) => <div className="db-report-row" key={status}><span>{status.replaceAll('_',' ')}</span><b>{count(status)}</b></div>)}</div>
            <div><h3>Priority breakdown</h3>{priorities.map((priority) => <div className="db-report-row" key={priority}><span>{priority}</span><b>{rows.filter((row) => row.priority === priority).length}</b></div>)}</div>
          </div>
        </>
      )}
    </section>
  );
}
