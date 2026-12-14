import { useEffect, useState } from 'react';
import { checkHealth } from '../api/client.js';

const services = [
  { label: 'PHP API', path: '/api/health' },
  { label: 'Cơ sở dữ liệu', path: '/api/health/db' },
];
const pending = { state: 'pending', text: 'Đang kiểm tra…' };

export default function HealthPage() {
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    Promise.all(services.map(async ({ path }) => {
      const result = await checkHealth(path, controller.signal);
      if (active) setResults(previous => ({ ...previous, [path]: result }));
    })).finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  const checking = services.some(({ path }) => !results[path]);
  function retry() {
    setResults({});
    setAttempt(previous => previous + 1);
  }

  return (
    <main className="container py-5">
      <h1>Hệ thống quản lý học sinh THPT</h1>
      <section className="health-panel" aria-labelledby="health-title">
        <h2 id="health-title">Kiểm tra khởi động</h2>
        <dl aria-live="polite">
          <div><dt>React</dt><dd className="success">Đã khởi động</dd></div>
          {services.map(({ path, label }) => {
            const result = results[path] || pending;
            return <div key={path}><dt>{label}</dt><dd className={result.state}>{result.text}</dd></div>;
          })}
        </dl>
        <button className="btn btn-dark" disabled={checking} onClick={retry}>Kiểm tra lại</button>
      </section>
    </main>
  );
}
