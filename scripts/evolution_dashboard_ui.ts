/**
 * Renders the self-contained real-time Evolution Loop Observability Dashboard.
 * Connects via SSE (/api/events) to visualize active/inactive agents, loop stages,
 * inter-agent communication, daily budget / meta-tooling alerts, and human RL feedback.
 */
export function renderEvolutionDashboardHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Claws in the Sand — Evolution Loop Monitor</title>
  <style>
    :root {
      --bg: #0b1220;
      --panel: #111a2e;
      --panel-alt: #16223a;
      --border: #253453;
      --text: #e6edf7;
      --muted: #8fa3c4;
      --active: #22c55e;
      --done: #38bdf8;
      --warn: #f59e0b;
      --danger: #fb7185;
      --accent: #a78bfa;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: radial-gradient(circle at top right, #162544 0%, var(--bg) 55%);
      color: var(--text);
      min-height: 100vh;
    }
    header {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--border);
      background: rgba(11, 18, 32, 0.88); backdrop-filter: blur(8px);
      position: sticky; top: 0; z-index: 10;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand h1 { margin: 0; font-size: 16px; letter-spacing: 0.2px; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
      border-radius: 999px; font-size: 12px; font-weight: 600; border: 1px solid var(--border);
      background: var(--panel);
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
    .dot.live { background: var(--active); box-shadow: 0 0 8px var(--active); }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    button {
      cursor: pointer; border-radius: 8px; border: 1px solid var(--border);
      background: var(--panel-alt); color: var(--text); padding: 6px 12px;
      font-size: 12px; font-weight: 600; transition: 120ms ease;
    }
    button:hover { border-color: var(--done); background: #1c2c4c; }
    button.primary { background: #1d4ed8; border-color: #3b82f6; }
    button.primary:hover { background: #2563eb; }
    button.good { background: #14532d; border-color: var(--active); }
    button.bad { background: #4c0519; border-color: var(--danger); }
    main { max-width: 1400px; margin: 0 auto; padding: 16px 20px 28px; display: grid; gap: 16px; }
    .card {
      background: var(--panel); border: 1px solid var(--border); border-radius: 12px;
      padding: 14px 16px;
    }
    .card h2 {
      margin: 0 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.8px;
      color: var(--muted); display: flex; justify-content: space-between; align-items: center;
    }
    .stepper {
      display: grid; grid-template-columns: repeat(7, minmax(110px, 1fr)); gap: 8px;
      overflow-x: auto;
    }
    .step {
      padding: 10px; border-radius: 10px; border: 1px solid var(--border);
      background: var(--panel-alt); text-align: center; font-size: 12px; position: relative;
    }
    .step .idx { font-size: 10px; color: var(--muted); display: block; margin-bottom: 3px; }
    .step.active {
      border-color: var(--active); background: rgba(34, 197, 94, 0.14);
      box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.35);
    }
    .step.done { border-color: var(--done); color: #bae6fd; }
    .banner {
      display: none; margin-top: 10px; padding: 10px 12px; border-radius: 8px;
      font-size: 13px; font-weight: 600;
    }
    .banner.warn { display: block; background: rgba(245, 158, 11, 0.16); border: 1px solid var(--warn); color: #fde68a; }
    .banner.handoff { display: block; background: rgba(167, 139, 250, 0.16); border: 1px solid var(--accent); color: #ddd6fe; }
    .grid-2 { display: grid; grid-template-columns: 1.35fr 1fr; gap: 16px; }
    @media (max-width: 980px) { .grid-2 { grid-template-columns: 1fr; } }
    .topology-wrap { width: 100%; overflow-x: auto; }
    svg.topology { width: 100%; height: 260px; display: block; }
    .agent-grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px;
    }
    @media (max-width: 720px) { .agent-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .agent-card {
      padding: 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--panel-alt);
      font-size: 12px;
    }
    .agent-card.active { border-color: var(--active); background: rgba(34, 197, 94, 0.1); }
    .agent-card.done { border-color: var(--done); }
    .agent-card.error { border-color: var(--danger); }
    .agent-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 4px; }
    .badge {
      font-size: 10px; padding: 2px 6px; border-radius: 999px; font-weight: 700; text-transform: uppercase;
      border: 1px solid var(--border); color: var(--muted);
    }
    .badge.active { color: #86efac; border-color: var(--active); }
    .badge.done { color: #7dd3fc; border-color: var(--done); }
    .badge.error { color: #fda4af; border-color: var(--danger); }
    .badge.model { color: #c4b5fd; border-color: #4c1d95; background: rgba(139, 92, 246, 0.14); }
    .muted { color: var(--muted); font-size: 12px; }
    .feed {
      display: flex; flex-direction: column; gap: 8px; max-height: 365px; overflow-y: auto;
      padding-right: 4px;
    }
    .msg {
      padding: 9px 10px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--panel-alt); font-size: 12px;
    }
    .msg-head { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; font-weight: 600; }
    .msg-kind { font-size: 10px; padding: 1px 6px; border-radius: 6px; background: #1e293b; color: #cbd5e1; }
    .msg-kind.tool_pivot { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
    .msg-kind.verdict { background: rgba(56, 189, 248, 0.2); color: #7dd3fc; }
    .msg-kind.rl_feedback { background: rgba(167, 139, 250, 0.22); color: #ddd6fe; }
    .metrics-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    @media (max-width: 780px) { .metrics-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .stat { padding: 10px; border-radius: 10px; background: var(--panel-alt); border: 1px solid var(--border); }
    .stat .label { font-size: 11px; color: var(--muted); }
    .stat .val { font-size: 19px; font-weight: 700; margin-top: 3px; }
    .bar { height: 7px; border-radius: 999px; background: #1e293b; overflow: hidden; margin-top: 6px; }
    .bar > div { height: 100%; background: linear-gradient(90deg, var(--active), var(--warn)); transition: width 240ms ease; }
    .rl-form { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
    select, input {
      background: var(--bg); color: var(--text); border: 1px solid var(--border);
      border-radius: 8px; padding: 7px 10px; font-size: 12px;
    }
    input[type="text"] { flex: 1; min-width: 220px; }
    .pillars { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
    @media (max-width: 780px) { .pillars { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .filter-row { display: flex; gap: 8px; align-items: center; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.45; } }
    .pulse { animation: pulse 1.3s infinite; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span class="pill"><span id="sse-dot" class="dot"></span><span id="sse-label">Connecting</span></span>
      <h1>Claws in the Sand — Evolution Loop Monitor</h1>
      <span id="run-pill" class="pill">Status: IDLE</span>
    </div>
    <div class="actions">
      <button id="btn-sim" class="primary">Simulate Live Cycle</button>
      <button id="btn-reset">Reset to Idle</button>
    </div>
  </header>

  <main>
    <section class="card">
      <h2>
        <span>Loop Stage Pipeline</span>
        <span id="hyp-label" class="muted">Hypothesis: none</span>
      </h2>
      <div id="stepper" class="stepper"></div>
      <div id="special-banner" class="banner"></div>
    </section>

    <section class="grid-2">
      <div class="card">
        <h2>
          <span>Agent Topology &amp; Live Activity</span>
          <span id="active-edge-label" class="muted">No active message edge</span>
        </h2>
        <div class="topology-wrap">
          <svg id="topology-svg" class="topology" viewBox="0 0 760 250" role="img" aria-label="Agent communication graph"></svg>
        </div>
        <div id="agent-grid" class="agent-grid"></div>
      </div>

      <div class="card">
        <h2>
          <span>Inter-Agent Communication Trace</span>
          <div class="filter-row">
            <select id="filter-agent" aria-label="Filter trace by agent">
              <option value="all">All Agents</option>
              <option value="observer">Observer</option>
              <option value="critic">Critic</option>
              <option value="builder">Builder</option>
              <option value="verifier">Verifier</option>
              <option value="explorer">Explorer</option>
              <option value="judge">Judge</option>
              <option value="human">Human RL</option>
            </select>
          </div>
        </h2>
        <div id="trace-feed" class="feed"></div>
      </div>
    </section>

    <section class="card">
      <h2>
        <span>Daily Token Budget, Adaptive Window &amp; Human RL Steering</span>
        <span id="scale-hint" class="muted">Soft 60m / Hard 120m</span>
      </h2>
      <div class="metrics-row" id="budget-metrics"></div>
      <div class="pillars" id="pillar-cards"></div>
      <form id="rl-form" class="rl-form">
        <select id="rl-pillar" aria-label="Quality pillar">
          <option value="visual_craft">Visual Craft</option>
          <option value="tactile_juice">Tactile Juice</option>
          <option value="diegetic_clarity">Diegetic Clarity</option>
          <option value="gameplay_depth">Gameplay Depth</option>
        </select>
        <input id="rl-reason" type="text" placeholder="Course-correct or reinforce direction (e.g., Sunset silhouette contrast looks great / Avoid neon chrome)" required />
        <button type="button" id="btn-rl-up" class="good">+1 Reinforce</button>
        <button type="button" id="btn-rl-down" class="bad">-1 Course-Correct</button>
      </form>
      <div id="antipattern-list" class="muted" style="margin-top:8px;"></div>
    </section>
  </main>

  <script>
    const STAGES = ['OBSERVE','DIAGNOSE','HYPOTHESIZE','IMPLEMENT','VERIFY_TIER_A','EVALUATE_TIER_B','RATCHET'];
    const POS = {
      observer: { x: 85, y: 65, label: 'Observer' },
      critic: { x: 265, y: 65, label: 'Critic' },
      builder: { x: 455, y: 65, label: 'Builder' },
      verifier: { x: 650, y: 65, label: 'Verifier' },
      explorer: { x: 360, y: 190, label: 'Explorer' },
      judge: { x: 560, y: 190, label: 'Blind Judge' },
    };
    const EDGES = [
      ['observer','critic'], ['critic','builder'], ['builder','verifier'],
      ['verifier','explorer'], ['verifier','judge'], ['explorer','judge'], ['judge','critic']
    ];
    let latestState = null;

    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    function render(data) {
      latestState = data;
      const rt = data.runtime;
      const digest = data.digest;
      const events = data.trace || [];

      document.getElementById('run-pill').textContent = 'Status: ' + rt.status + ' (' + rt.currentStage + ')';
      document.getElementById('hyp-label').textContent = 'Hypothesis: ' + (rt.activeHypothesisId || 'none');

      // Stepper
      const activeIdx = STAGES.indexOf(rt.currentStage);
      document.getElementById('stepper').innerHTML = STAGES.map((st, idx) => {
        const cls = rt.currentStage === st ? 'step active' : (activeIdx > idx ? 'step done' : 'step');
        return '<div class="' + cls + '"><span class="idx">STEP ' + (idx + 1) + '</span><strong>' + st.replace(/_/g, ' ') + '</strong></div>';
      }).join('');

      const banner = document.getElementById('special-banner');
      if (rt.currentStage === 'META_TOOLING_PIVOT' || rt.budget.metaToolingPivotTriggered) {
        banner.className = 'banner warn';
        banner.textContent = 'META-TOOLING PIVOT ACTIVE: ' + (rt.budget.metaToolingReason || 'High token burn detected — building dedicated zero-token validation tooling before resuming feature work.');
      } else if (rt.currentStage === 'PAUSED_HANDOFF' || rt.status === 'PAUSED_HANDOFF') {
        banner.className = 'banner handoff';
        banner.textContent = 'DAILY CUTOFF HANDOFF SAVED: State dumped cleanly to evolution/session_handoff.md for next-day resume.';
      } else {
        banner.className = 'banner';
        banner.textContent = '';
      }

      // Active edge from latest agent-to-agent event
      const lastAgentMsg = [...events].reverse().find(e => POS[e.fromAgent] && POS[e.toAgent]);
      document.getElementById('active-edge-label').textContent = lastAgentMsg
        ? ('Latest handoff: ' + lastAgentMsg.fromAgent + ' → ' + lastAgentMsg.toAgent)
        : 'No active message edge';

      // SVG Topology
      const svg = document.getElementById('topology-svg');
      const agentMap = Object.fromEntries((rt.agents || []).map(a => [a.id, a]));
      const defs = '<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/></marker><marker id="arr-hot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker></defs>';
      const edgeSvg = EDGES.map(([u, v]) => {
        const a = POS[u], b = POS[v];
        const isHot = lastAgentMsg && lastAgentMsg.fromAgent === u && lastAgentMsg.toAgent === v;
        return '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (isHot ? '#38bdf8' : '#334155') + '" stroke-width="' + (isHot ? 3 : 1.5) + '" stroke-dasharray="' + (isHot ? '6 4' : 'none') + '" marker-end="url(#' + (isHot ? 'arr-hot' : 'arr') + ')" />';
      }).join('');
      const nodeSvg = Object.entries(POS).map(([id, p]) => {
        const ag = agentMap[id] || { state: 'inactive', model: 'none', role: p.label };
        const color = ag.state === 'active' ? '#22c55e' : ag.state === 'done' ? '#38bdf8' : ag.state === 'error' ? '#fb7185' : '#475569';
        const fill = ag.state === 'active' ? '#122b23' : '#16223a';
        const pulseRing = ag.state === 'active' ? '<rect class="pulse" x="' + (p.x - 66) + '" y="' + (p.y - 28) + '" width="132" height="56" rx="12" fill="none" stroke="#22c55e" stroke-width="2" />' : '';
        return pulseRing +
          '<rect x="' + (p.x - 62) + '" y="' + (p.y - 24) + '" width="124" height="48" rx="10" fill="' + fill + '" stroke="' + color + '" stroke-width="2" />' +
          '<text x="' + p.x + '" y="' + (p.y - 3) + '" text-anchor="middle" fill="#e6edf7" font-size="12" font-weight="700">' + esc(p.label) + '</text>' +
          '<text x="' + p.x + '" y="' + (p.y + 14) + '" text-anchor="middle" fill="' + color + '" font-size="10" font-weight="600">' + esc(ag.state.toUpperCase() + ' · ' + ag.model) + '</text>';
      }).join('');
      svg.innerHTML = defs + edgeSvg + nodeSvg;

      // Agent cards
      document.getElementById('agent-grid').innerHTML = (rt.agents || []).map(a =>
        '<div class="agent-card ' + esc(a.state) + '">' +
          '<div class="agent-top"><strong>' + esc(a.role) + '</strong><span class="badge ' + esc(a.state) + '">' + esc(a.state) + '</span></div>' +
          '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;"><span class="badge model">model: ' + esc(a.model) + '</span></div>' +
          '<div class="muted">' + esc(a.currentTask || 'Waiting for handoff') + '</div>' +
        '</div>'
      ).join('');

      // Trace feed
      const filter = document.getElementById('filter-agent').value;
      const filtered = [...events].reverse().filter(e => filter === 'all' || e.fromAgent === filter || e.toAgent === filter);
      document.getElementById('trace-feed').innerHTML = filtered.length === 0
        ? '<div class="muted">No communication events logged yet. Click "Simulate Live Cycle" to preview real-time agent handoffs.</div>'
        : filtered.map(e =>
          '<div class="msg">' +
            '<div class="msg-head"><span>' + esc(e.fromAgent) + ' → ' + esc(e.toAgent) + '</span><span class="msg-kind ' + esc(e.kind) + '">' + esc(e.stage + ' · ' + e.kind) + '</span></div>' +
            '<div>' + esc(e.summary) + '</div>' +
            '<div class="muted" style="margin-top:4px;">' + esc(new Date(e.timestamp).toLocaleTimeString()) + '</div>' +
          '</div>'
        ).join('');

      // Budget + adaptive scale
      const b = rt.budget;
      const pctTime = Math.min(100, Math.round((b.elapsedMinutes / Math.max(1, b.hardCutoffMinutes)) * 100));
      const scaleNote = b.dailyUsagePct > 0 && b.dailyUsagePct < 10
        ? 'Under 10% quota — eligible to scale window +30m'
        : 'Soft ' + b.softWindowMinutes + 'm / Hard ' + b.hardCutoffMinutes + 'm';
      document.getElementById('scale-hint').textContent = scaleNote;

      document.getElementById('budget-metrics').innerHTML =
        '<div class="stat"><div class="label">Session Time</div><div class="val">' + b.elapsedMinutes + ' / ' + b.softWindowMinutes + 'm</div><div class="bar"><div style="width:' + pctTime + '%"></div></div></div>' +
        '<div class="stat"><div class="label">Daily Quota Used</div><div class="val">' + b.dailyUsagePct + '%</div><div class="bar"><div style="width:' + Math.min(100, b.dailyUsagePct) + '%"></div></div></div>' +
        '<div class="stat"><div class="label">Ratchet Wins / Rejects</div><div class="val">' + (digest.acceptedCount || 0) + ' / ' + (digest.rejectedCount || 0) + '</div></div>' +
        '<div class="stat"><div class="label">Merges Since Deep Playtest</div><div class="val">' + (digest.mergesSinceDeepPlaythrough || 0) + ' / 3</div></div>';

      // Pillars
      document.getElementById('pillar-cards').innerHTML = Object.entries(digest.pillars || {}).map(([k, p]) =>
        '<div class="stat"><div class="label">' + esc(k.replace('_', ' ')) + ' (w=' + p.weight + ')</div>' +
        '<div class="val" style="font-size:15px;">Bandit: ' + p.banditScore + '</div>' +
        '<div class="muted">+1: ' + p.humanPositive + ' · -1: ' + p.humanNegative + '</div></div>'
      ).join('');

      const anti = digest.activeAntiPatterns || [];
      document.getElementById('antipattern-list').innerHTML = anti.length
        ? '<strong>Active -1 Anti-Pattern Guardrails:</strong> ' + anti.map(esc).join(' · ')
        : 'Active -1 Anti-Pattern Guardrails: none yet.';
    }

    async function fetchState() {
      const res = await fetch('/api/state');
      render(await res.json());
    }

    async function sendRl(reward) {
      const pillar = document.getElementById('rl-pillar').value;
      const reasonEl = document.getElementById('rl-reason');
      const reason = reasonEl.value.trim();
      if (!reason) { reasonEl.focus(); return; }
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reward, pillar, reason })
      });
      reasonEl.value = '';
      await fetchState();
    }

    document.getElementById('btn-rl-up').addEventListener('click', () => sendRl(1));
    document.getElementById('btn-rl-down').addEventListener('click', () => sendRl(-1));
    document.getElementById('filter-agent').addEventListener('change', () => latestState && render(latestState));
    document.getElementById('btn-sim').addEventListener('click', () => fetch('/api/simulate', { method: 'POST' }));
    document.getElementById('btn-reset').addEventListener('click', () => fetch('/api/reset', { method: 'POST' }));

    function connectSse() {
      const es = new EventSource('/api/events');
      const dot = document.getElementById('sse-dot');
      const lbl = document.getElementById('sse-label');
      es.onopen = () => { dot.className = 'dot live'; lbl.textContent = 'Live SSE'; };
      es.onmessage = (ev) => { try { render(JSON.parse(ev.data)); } catch {} };
      es.onerror = () => { dot.className = 'dot'; lbl.textContent = 'Reconnecting'; };
    }

    fetchState();
    connectSse();
  </script>
</body>
</html>`;
}
