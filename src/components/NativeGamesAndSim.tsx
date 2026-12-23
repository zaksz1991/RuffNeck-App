import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Headphones,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { PlatformItem } from '../types';

export interface PlatformCrudProps {
  items: PlatformItem[];
  onCreateItem: (
    data: Omit<PlatformItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<PlatformItem, 'title' | 'subtitle' | 'category' | 'status' | 'metricValue' | 'dataJson'>>,
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
}

// --- CALLORIA: Interactive Contact-Centre Career & Operations Simulator ---
interface SimOption {
  label: string;
  empathy: number;
  resolution: number;
  sla: number;
  feedback: string;
}

interface SimStep {
  customerLine: string;
  options: SimOption[];
}

interface SimScenario {
  id: string;
  title: string;
  channel: string;
  difficulty: string;
  context: string;
  steps: SimStep[];
}

const CALLORIA_SCENARIOS: SimScenario[] = [
  {
    id: 'billing-escalation',
    title: 'Double Charge Escalation',
    channel: 'Voice Call',
    difficulty: 'Intermediate',
    context: 'Customer in Kano was debited twice (₦15,000) for a digital service bundle and sounds frustrated.',
    steps: [
      {
        customerLine:
          '"Hello! Your app just charged my card twice! I need my ₦15,000 back right now or I am reporting this everywhere!"',
        options: [
          {
            label: 'Acknowledge warmly, apologize sincerely, and ask for the transaction reference to check immediately.',
            empathy: 34,
            resolution: 30,
            sla: 34,
            feedback: 'Strong de-escalation — you validated emotion before asking for verification data.',
          },
          {
            label: 'Tell them calmly that banks sometimes do double debits and they should wait 48 hours.',
            empathy: 12,
            resolution: 15,
            sla: 20,
            feedback: 'Deflecting before verifying creates distrust and raises escalation risk.',
          },
          {
            label: 'Interrupt and say "Give me your reference number first before shouting."',
            empathy: 0,
            resolution: 10,
            sla: 12,
            feedback: 'Confrontational phrasing fails QA tone compliance immediately.',
          },
        ],
      },
      {
        customerLine:
          '"Okay, the reference is RN-88421. How do I even know you are not stalling me?"',
        options: [
          {
            label: 'Confirm RN-88421 live, explain exact reversal timeline (under 24 hrs), and send a WhatsApp ticket receipt.',
            empathy: 33,
            resolution: 36,
            sla: 33,
            feedback: 'Excellent transparency, concrete SLA timeline, and written confirmation.',
          },
          {
            label: 'Say you will escalate to finance and disconnect without giving a ticket ID.',
            empathy: 14,
            resolution: 16,
            sla: 14,
            feedback: 'Customers need a reference ID and clear next update time.',
          },
        ],
      },
      {
        customerLine: '"Alright, thank you. Is there anything else I need to do on my side?"',
        options: [
          {
            label: 'Confirm zero extra steps needed, share your direct follow-up channel, and ask if anything else can help.',
            empathy: 33,
            resolution: 34,
            sla: 33,
            feedback: 'Textbook closing — reassuring, clear, and customer-centric.',
          },
          {
            label: 'Just say "No, bye." and end the call.',
            empathy: 10,
            resolution: 18,
            sla: 25,
            feedback: 'Abrupt closings lower CSAT scores even after a resolved issue.',
          },
        ],
      },
    ],
  },
  {
    id: 'rural-data-drop',
    title: 'Rural Network & Data Issue',
    channel: 'WhatsApp Support',
    difficulty: 'Core',
    context: 'A cooperative leader outside Kano bought a 5GB data bundle that has not reflected after 10 minutes.',
    steps: [
      {
        customerLine:
          '"Please help, our team paid for 5GB Airtel data for our field meeting and nothing entered yet."',
        options: [
          {
            label: 'Greet politely, confirm the recipient phone prefix & order ref, and check delivery queue status.',
            empathy: 35,
            resolution: 35,
            sla: 34,
            feedback: 'Great structured triage — protects accuracy and reassures the group leader.',
          },
          {
            label: 'Tell them to restart their phone and message back tomorrow.',
            empathy: 10,
            resolution: 12,
            sla: 12,
            feedback: 'Poor urgency handling for an active field meeting.',
          },
        ],
      },
      {
        customerLine: '"Phone is 0802-XXX-4410, ref DAT-1092. Our meeting starts in 20 minutes!"',
        options: [
          {
            label: 'Re-trigger priority delivery, share the balance USSD check code, and offer instant backup SMS confirmation.',
            empathy: 35,
            resolution: 35,
            sla: 33,
            feedback: 'Fast SLA execution plus practical low-bandwidth fallback (USSD).',
          },
          {
            label: 'Ask them to send their ATM card PIN so you can refund faster.',
            empathy: 0,
            resolution: 0,
            sla: 0,
            feedback: 'Critical security violation! Never request PINs, OTPs, or sensitive credentials.',
          },
        ],
      },
      {
        customerLine: '"Received! 5GB is active now. God bless your team."',
        options: [
          {
            label: 'Celebrate briefly, send a quick receipt summary, and wish their cooperative a productive meeting.',
            empathy: 30,
            resolution: 30,
            sla: 33,
            feedback: 'Warm localized closing builds lasting trust and referrals.',
          },
          {
            label: 'Close ticket silently with no reply.',
            empathy: 12,
            resolution: 20,
            sla: 22,
            feedback: 'Always confirm closure politely to boost repeat business.',
          },
        ],
      },
    ],
  },
  {
    id: 'vip-saas-onboarding',
    title: 'NGO & SME Portal Onboarding',
    channel: 'Live Chat',
    difficulty: 'Advanced',
    context: 'An NGO coordinator needs help setting up staff accounts and a monthly reporting dashboard before Friday.',
    steps: [
      {
        customerLine:
          '"We have 12 field staff and zero tech background. Can we realistically launch our dashboard by Friday?"',
        options: [
          {
            label: 'Reassure with a clear 3-step milestone checklist (accounts, template import, 30-min team training).',
            empathy: 34,
            resolution: 34,
            sla: 33,
            feedback: 'Converts anxiety into a concrete, confidence-building rollout plan.',
          },
          {
            label: 'Send a 40-page technical PDF manual and wish them luck.',
            empathy: 8,
            resolution: 12,
            sla: 18,
            feedback: 'Overwhelms non-technical clients instead of guiding adoption.',
          },
        ],
      },
      {
        customerLine: '"Our Excel sheet has messy dates and blank phone numbers. Will that break the dashboard?"',
        options: [
          {
            label: 'Offer a quick data-cleaning pass first, explain which 3 columns are required, and book a short verification call.',
            empathy: 33,
            resolution: 36,
            sla: 34,
            feedback: 'Proactive quality control demonstrates real BI & operations expertise.',
          },
          {
            label: 'Say "Yes it will break, fix it yourself and come back next week."',
            empathy: 4,
            resolution: 10,
            sla: 10,
            feedback: 'Harsh phrasing and misses the Friday deadline.',
          },
        ],
      },
      {
        customerLine: '"Awesome! Sending our sheet now. When do we review?"',
        options: [
          {
            label: 'Confirm receipt window, lock a specific review slot tomorrow, and log the kickoff in their Client Portal.',
            empathy: 33,
            resolution: 30,
            sla: 33,
            feedback: 'Clear accountability, exact next milestone, and clean CRM hand-off.',
          },
          {
            label: 'Reply "Whenever I am free."',
            empathy: 12,
            resolution: 14,
            sla: 10,
            feedback: 'Vague commitments break client trust in enterprise onboarding.',
          },
        ],
      },
    ],
  },
];

export function CalloriaNativeApp({ items, onCreateItem, onDeleteItem }: PlatformCrudProps) {
  const [scenarioId, setScenarioId] = useState(CALLORIA_SCENARIOS[0].id);
  const scenario = CALLORIA_SCENARIOS.find((s) => s.id === scenarioId) || CALLORIA_SCENARIOS[0];
  const [stepIdx, setStepIdx] = useState(0);
  const [empathy, setEmpathy] = useState(0);
  const [resolution, setResolution] = useState(0);
  const [sla, setSla] = useState(0);
  const [feedbackLog, setFeedbackLog] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [finished, scenarioId]);

  const resetRun = (nextId?: string) => {
    if (nextId) setScenarioId(nextId);
    setStepIdx(0);
    setEmpathy(0);
    setResolution(0);
    setSla(0);
    setFeedbackLog([]);
    setFinished(false);
    setElapsedSec(0);
    setSavedNotice(null);
  };

  const handleChoice = async (opt: SimOption) => {
    const nextE = empathy + opt.empathy;
    const nextR = resolution + opt.resolution;
    const nextS = sla + opt.sla;
    const nextLog = [...feedbackLog, opt.feedback];
    setEmpathy(nextE);
    setResolution(nextR);
    setSla(nextS);
    setFeedbackLog(nextLog);

    if (stepIdx + 1 < scenario.steps.length) {
      setStepIdx((i) => i + 1);
      return;
    }

    setFinished(true);
    const totalScore = Math.min(100, Math.round((nextE + nextR + nextS) / 3));
    setSaving(true);
    try {
      await onCreateItem({
        platformId: 'platform-calloria',
        itemType: 'sim_score',
        title: `${scenario.title} — ${totalScore}%`,
        subtitle: `${scenario.channel} · ${elapsedSec}s · Empathy ${Math.min(100, nextE)} / Resolution ${Math.min(100, nextR)} / SLA ${Math.min(100, nextS)}`,
        category: scenario.channel,
        status: totalScore >= 85 ? 'Passed' : totalScore >= 60 ? 'Review' : 'Retry',
        metricValue: totalScore,
        dataJson: JSON.stringify({ empathy: nextE, resolution: nextR, sla: nextS, elapsedSec }),
      });
      setSavedNotice('QA Scorecard saved to your CALLORIA training history.');
    } finally {
      setSaving(false);
    }
  };

  const totalFinal = Math.min(100, Math.round((empathy + resolution + sla) / 3));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B1220] text-[#38BDF8] flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                CALLORIA Live Contact-Centre Desk
              </h3>
              <p className="text-xs text-[#64748B]">
                Built-in career &amp; operations QA simulator (zero external launch needed)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-mono font-semibold tabular-nums">
              {String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:
              {String(elapsedSec % 60).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => resetRun()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E4E8F0] rounded-lg cursor-pointer hover:bg-[#EEF2F7]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Scenario selector */}
        <div className="flex flex-wrap gap-2">
          {CALLORIA_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => resetRun(sc.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                sc.id === scenario.id
                  ? 'bg-[#0B1220] text-[#38BDF8] border-[#0B1220]'
                  : 'bg-white text-[#475569] border-[#E4E8F0] hover:border-[#BFDBFE]'
              }`}
            >
              {sc.title}
            </button>
          ))}
        </div>

        <p className="text-xs text-[#475569] bg-[#F8FAFC] border border-[#E4E8F0] rounded-lg px-3 py-2">
          <strong>Queue Context ({scenario.channel} · {scenario.difficulty}):</strong> {scenario.context}
        </p>

        {!finished ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-gradient-to-br from-[#020B1C] to-[#0B1E3A] text-white p-4 space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8]">
                Turn {stepIdx + 1} of {scenario.steps.length} · Incoming Customer Message
              </p>
              <p className="text-sm leading-relaxed font-medium">
                {scenario.steps[stepIdx].customerLine}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#0F172A]">Choose your response:</p>
              {scenario.steps[stepIdx].options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void handleChoice(opt)}
                  className="w-full text-left p-3.5 rounded-xl border border-[#E4E8F0] bg-white hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/60 transition-all cursor-pointer text-xs sm:text-sm text-[#0F172A] leading-relaxed"
                >
                  <span className="inline-block mr-2 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[#EEF2F7] text-[#1D4ED8]">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  {opt.label}
                </button>
              ))}
            </div>

            {feedbackLog.length > 0 && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46]">
                <strong>Last Turn Coach Tip:</strong> {feedbackLog[feedbackLog.length - 1]}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-gradient-to-br from-[#065F46] to-[#0D9488] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-200">
                  Simulation Complete · QA Scorecard
                </p>
                <h4 className="text-2xl font-bold mt-0.5 tabular-nums">{totalFinal}% Overall QA</h4>
                <p className="text-xs text-emerald-100 mt-1">
                  Empathy: {Math.min(100, empathy)} · Resolution: {Math.min(100, resolution)} · SLA: {Math.min(100, sla)} · Time: {elapsedSec}s
                </p>
              </div>
              <button
                type="button"
                onClick={() => resetRun()}
                className="px-4 py-2 rounded-xl bg-white text-[#065F46] text-xs font-bold cursor-pointer hover:bg-emerald-50 shrink-0"
              >
                Run Again
              </button>
            </div>
            {saving && <p className="text-xs text-[#64748B]">Saving scorecard...</p>}
            {savedNotice && <p className="text-xs text-[#15803D] font-medium">{savedNotice}</p>}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">Turn-by-Turn Coach Review</p>
              {feedbackLog.map((fb, i) => (
                <div
                  key={i}
                  className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E4E8F0] rounded-lg p-3"
                >
                  <strong>Turn {i + 1}:</strong> {fb}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <aside className="lg:col-span-4 surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#D97706]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Recent QA Scorecards ({items.length})
          </h3>
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Finish any call scenario to record your QA performance here.
          </p>
        ) : (
          <div className="space-y-2">
            {items.slice(0, 8).map((it) => (
              <div
                key={it.id}
                className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A] truncate">{it.title}</p>
                  <p className="text-[11px] text-[#64748B] truncate">{it.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteItem(it.id)}
                  className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer shrink-0"
                  aria-label="Delete score"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

// --- KANO RUN: Native Playable Endless Highway Game ---
export function KanoRunNativeApp({ items, onCreateItem, onDeleteItem }: PlatformCrudProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [bestLocal, setBestLocal] = useState(0);
  const [gameOverMsg, setGameOverMsg] = useState<string | null>(null);
  const playerLaneRef = useRef(1); // 0, 1, 2
  const stateRef = useRef<{
    active: boolean;
    score: number;
    speed: number;
    obstacles: Array<{ lane: number; y: number; kind: 'danfo' | 'truck' | 'coin' }>;
    spawnTimer: number;
    stripeOffset: number;
  }>({ active: false, score: 0, speed: 5, obstacles: [], spawnTimer: 0, stripeOffset: 0 });

  const topScore = items.reduce((m, it) => Math.max(m, it.metricValue || 0), bestLocal);

  const steer = (dir: -1 | 1) => {
    playerLaneRef.current = Math.max(0, Math.min(2, playerLaneRef.current + dir));
  };

  const startGame = () => {
    playerLaneRef.current = 1;
    stateRef.current = {
      active: true,
      score: 0,
      speed: 4.8,
      obstacles: [],
      spawnTimer: 0,
      stripeOffset: 0,
    };
    setScore(0);
    setGameOverMsg(null);
    setRunning(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        steer(-1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        steer(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const W = canvas.width;
    const H = canvas.height;
    const laneXs = [W * 0.28, W * 0.5, W * 0.72];

    const drawFrame = () => {
      const st = stateRef.current;
      // Sky / Kano dusk horizon
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#020B1C');
      sky.addColorStop(0.28, '#0B1E3A');
      sky.addColorStop(1, '#1E293B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Side sand shoulders
      ctx.fillStyle = '#92400E';
      ctx.fillRect(0, 0, W * 0.14, H);
      ctx.fillRect(W * 0.86, 0, W * 0.14, H);

      // Asphalt road
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(W * 0.14, 0, W * 0.72, H);

      // Road edge cyan lines
      ctx.fillStyle = '#00B4FF';
      ctx.fillRect(W * 0.14, 0, 4, H);
      ctx.fillRect(W * 0.86 - 4, 0, 4, H);

      // Lane dashes
      if (st.active) {
        st.stripeOffset = (st.stripeOffset + st.speed) % 48;
      }
      ctx.fillStyle = '#FACC15';
      for (let y = st.stripeOffset - 48; y < H; y += 48) {
        ctx.fillRect(W * 0.39 - 2, y, 4, 24);
        ctx.fillRect(W * 0.61 - 2, y, 4, 24);
      }

      if (st.active) {
        st.score += 0.25;
        st.speed = Math.min(12.5, 4.8 + st.score / 220);
        st.spawnTimer -= 1;
        if (st.spawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 3);
          const roll = Math.random();
          const kind = roll < 0.32 ? 'coin' : roll < 0.72 ? 'danfo' : 'truck';
          st.obstacles.push({ lane, y: -60, kind });
          st.spawnTimer = Math.max(24, Math.floor(58 - st.speed * 2.5));
        }
        for (const ob of st.obstacles) ob.y += st.speed;

        const py = H - 72;
        const pLane = playerLaneRef.current;
        for (let i = st.obstacles.length - 1; i >= 0; i--) {
          const ob = st.obstacles[i];
          if (ob.y > H + 70) {
            st.obstacles.splice(i, 1);
            continue;
          }
          if (ob.lane === pLane && Math.abs(ob.y - py) < 42) {
            if (ob.kind === 'coin') {
              st.score += 25;
              st.obstacles.splice(i, 1);
            } else {
              st.active = false;
              const finalScore = Math.floor(st.score);
              setScore(finalScore);
              setBestLocal((b) => Math.max(b, finalScore));
              setRunning(false);
              setGameOverMsg(`Crash! Final run score: ${finalScore} pts.`);
              void onCreateItem({
                platformId: 'platform-kano-run',
                itemType: 'game_score',
                title: `Kano Run — ${finalScore} pts`,
                subtitle: `Top speed ${st.speed.toFixed(1)}x`,
                category: 'Arcade',
                status: 'Completed',
                metricValue: finalScore,
                dataJson: JSON.stringify({ score: finalScore }),
              });
            }
          }
        }
        setScore(Math.floor(st.score));
      }

      // Draw obstacles & coins
      for (const ob of st.obstacles) {
        const cx = laneXs[ob.lane];
        if (ob.kind === 'coin') {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(cx, ob.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#92400E';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('₦', cx, ob.y + 4);
        } else if (ob.kind === 'danfo') {
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(cx - 22, ob.y - 26, 44, 52);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(cx - 17, ob.y - 16, 34, 14);
        } else {
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(cx - 24, ob.y - 30, 48, 60);
          ctx.fillStyle = '#FEE2E2';
          ctx.fillRect(cx - 18, ob.y - 20, 36, 12);
        }
      }

      // Draw player car
      const px = laneXs[playerLaneRef.current];
      const py = H - 72;
      ctx.fillStyle = '#00B4FF';
      ctx.fillRect(px - 22, py - 28, 44, 56);
      ctx.fillStyle = '#020B1C';
      ctx.fillRect(px - 16, py - 14, 32, 16);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(px - 18, py - 28, 10, 5);
      ctx.fillRect(px + 8, py - 28, 10, 5);

      // HUD
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`SCORE ${Math.floor(st.score)}`, 16, 28);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FACC15';
      ctx.fillText(`BEST ${Math.max(topScore, Math.floor(st.score))}`, W - 16, 28);

      raf = requestAnimationFrame(drawFrame);
    };

    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [onCreateItem, topScore]);

  const leaderboard = [...items].sort((a, b) => (b.metricValue || 0) - (a.metricValue || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Kano Run — Built-in Highway Game
            </h3>
            <p className="text-xs text-[#64748B]">
              Use Arrow keys, A/D, or the steering buttons below to dodge Kano traffic &amp; grab golden ₦ coins.
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Restart Run' : 'Play Kano Run'}</span>
          </button>
        </div>

        <div className="flex justify-center bg-[#020B1C] rounded-2xl p-3">
          <canvas
            ref={canvasRef}
            width={420}
            height={420}
            className="w-full max-w-[420px] rounded-xl border border-[#00B4FF]/30"
          />
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => steer(-1)}
            className="px-6 py-3 rounded-xl bg-[#0B1220] text-white font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" /> Left
          </button>
          <div className="text-center font-mono text-sm font-bold text-[#0F172A] min-w-[90px] tabular-nums">
            {score} pts
          </div>
          <button
            type="button"
            onClick={() => steer(1)}
            className="px-6 py-3 rounded-xl bg-[#0B1220] text-white font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-95"
          >
            Right <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        {gameOverMsg && (
          <p className="text-center text-xs font-semibold text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg py-2">
            {gameOverMsg}
          </p>
        )}
      </section>

      <aside className="lg:col-span-4 surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#D97706]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Top Runs ({leaderboard.length})</h3>
        </div>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-[#64748B]">Play a run to post your first Kano Run score.</p>
        ) : (
          <div className="space-y-2">
            {leaderboard.slice(0, 8).map((it, i) => (
              <div
                key={it.id}
                className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-[#0F172A]">
                  #{i + 1} · {it.metricValue} pts
                </span>
                <button
                  type="button"
                  onClick={() => void onDeleteItem(it.id)}
                  className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                  aria-label="Delete run"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

// --- KANO KEKE: Native Playable Keke Napep Street Arcade ---
const KEKE_STOPS = ['Sabon Gari', 'Farm Centre', 'BUK Road', 'Zoo Road', 'Kofar Nassarawa'];

export function KanoKekeNativeApp({ items, onCreateItem, onDeleteItem }: PlatformCrudProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [fares, setFares] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);
  const [summary, setSummary] = useState<string | null>(null);
  const posRef = useRef({ x: 200, y: 200 });
  const keysRef = useRef<Set<string>>(new Set());
  const gameRef = useRef({
    active: false,
    fares: 0,
    trips: 0,
    passenger: { x: 80, y: 100, stop: 'Sabon Gari' },
    hazards: [
      { x: 140, y: 140, dx: 1.5, dy: 0 },
      { x: 260, y: 270, dx: -1.6, dy: 0 },
    ],
  });

  const nudge = (dx: number, dy: number) => {
    posRef.current = {
      x: Math.max(24, Math.min(396, posRef.current.x + dx)),
      y: Math.max(24, Math.min(356, posRef.current.y + dy)),
    };
  };

  const startShift = () => {
    posRef.current = { x: 210, y: 190 };
    gameRef.current = {
      active: true,
      fares: 0,
      trips: 0,
      passenger: { x: 90, y: 90, stop: KEKE_STOPS[0] },
      hazards: [
        { x: 120, y: 150, dx: 1.8, dy: 0 },
        { x: 300, y: 260, dx: -2.0, dy: 0 },
      ],
    };
    setFares(0);
    setTimeLeft(45);
    setSummary(null);
    setRunning(true);
  };

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setTimeLeft((sec) => {
        if (sec <= 1) {
          gameRef.current.active = false;
          setRunning(false);
          const earned = gameRef.current.fares;
          const trips = gameRef.current.trips;
          setSummary(`Shift complete! ${trips} trips · ₦${earned.toLocaleString('en-NG')} earned.`);
          void onCreateItem({
            platformId: 'platform-kano-keke',
            itemType: 'game_score',
            title: `Kano Keke Shift — ₦${earned.toLocaleString('en-NG')}`,
            subtitle: `${trips} passenger trips in 45s`,
            category: 'Keke Arcade',
            status: 'Completed',
            metricValue: earned,
            dataJson: JSON.stringify({ earned, trips }),
          });
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, onCreateItem]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && gameRef.current.active) {
        e.preventDefault();
      }
      keysRef.current.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    const loop = () => {
      const g = gameRef.current;
      const W = canvas.width;
      const H = canvas.height;

      if (g.active) {
        const sp = 3.4;
        if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) nudge(-sp, 0);
        if (keysRef.current.has('arrowright') || keysRef.current.has('d')) nudge(sp, 0);
        if (keysRef.current.has('arrowup') || keysRef.current.has('w')) nudge(0, -sp);
        if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) nudge(0, sp);

        for (const h of g.hazards) {
          h.x += h.dx;
          if (h.x < 30 || h.x > W - 30) h.dx *= -1;
          if (Math.hypot(posRef.current.x - h.x, posRef.current.y - h.y) < 26) {
            g.fares = Math.max(0, g.fares - 100);
            setFares(g.fares);
            posRef.current = { x: 210, y: 190 };
          }
        }

        if (Math.hypot(posRef.current.x - g.passenger.x, posRef.current.y - g.passenger.y) < 30) {
          g.fares += 300;
          g.trips += 1;
          setFares(g.fares);
          g.passenger = {
            x: 40 + Math.random() * (W - 80),
            y: 55 + Math.random() * (H - 95),
            stop: KEKE_STOPS[Math.floor(Math.random() * KEKE_STOPS.length)],
          };
        }
      }

      // Kano plaza map
      ctx.fillStyle = '#E5E7EB';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 110, W, 60);
      ctx.fillRect(0, 230, W, 60);
      ctx.fillRect(180, 0, 60, H);

      // Passenger pickup pin
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(g.passenger.x, g.passenger.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STOP', g.passenger.x, g.passenger.y + 4);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(g.passenger.stop, g.passenger.x, g.passenger.y - 19);

      // Moving traffic cones / hazards
      for (const h of g.hazards) {
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(h.x - 12, h.y - 12, 24, 24);
        ctx.fillStyle = '#FEE2E2';
        ctx.fillRect(h.x - 6, h.y - 3, 12, 6);
      }

      // Iconic yellow/black Kano Keke Napep
      const p = posRef.current;
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(p.x - 16, p.y - 18, 32, 36);
      ctx.fillStyle = '#020B1C';
      ctx.fillRect(p.x - 13, p.y - 14, 26, 12);
      ctx.fillRect(p.x - 16, p.y + 10, 32, 6);

      // Top HUD
      ctx.fillStyle = 'rgba(2,11,28,0.82)';
      ctx.fillRect(0, 0, W, 32);
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`FARES ₦${g.fares}`, 12, 21);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`TRIPS ${g.trips}`, W - 12, 21);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const topShifts = [...items].sort((a, b) => (b.metricValue || 0) - (a.metricValue || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Kano Keke — Street Fare Arcade
            </h3>
            <p className="text-xs text-[#64748B]">
              Pick up passengers across Kano stops (₦300 each) &amp; dodge red road hazards before the 45s shift ends.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] font-mono text-xs font-bold tabular-nums">
              {timeLeft}s
            </span>
            <button
              type="button"
              onClick={startShift}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{running ? 'Restart Shift' : 'Start Keke Shift'}</span>
            </button>
          </div>
        </div>

        <div className="flex justify-center bg-[#020B1C] rounded-2xl p-3">
          <canvas
            ref={canvasRef}
            width={420}
            height={380}
            className="w-full max-w-[420px] rounded-xl border border-[#FACC15]/40"
          />
        </div>

        {/* Touch D-Pad */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => nudge(0, -24)}
            className="p-2.5 rounded-xl bg-[#0B1220] text-[#FACC15] cursor-pointer"
            aria-label="Move up"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudge(-24, 0)}
              className="p-2.5 rounded-xl bg-[#0B1220] text-[#FACC15] cursor-pointer"
              aria-label="Move left"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="px-3 text-xs font-mono font-bold text-[#0F172A] tabular-nums">
              ₦{fares}
            </span>
            <button
              type="button"
              onClick={() => nudge(24, 0)}
              className="p-2.5 rounded-xl bg-[#0B1220] text-[#FACC15] cursor-pointer"
              aria-label="Move right"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => nudge(0, 24)}
            className="p-2.5 rounded-xl bg-[#0B1220] text-[#FACC15] cursor-pointer"
            aria-label="Move down"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>

        {summary && (
          <p className="text-center text-xs font-semibold text-[#166534] bg-[#DCFCE7] border border-[#BBF7D0] rounded-lg py-2">
            {summary}
          </p>
        )}
      </section>

      <aside className="lg:col-span-4 surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#D97706]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Best Shifts ({topShifts.length})</h3>
        </div>
        {topShifts.length === 0 ? (
          <p className="text-xs text-[#64748B]">Finish a 45-second shift to save your best earnings.</p>
        ) : (
          <div className="space-y-2">
            {topShifts.slice(0, 8).map((it, i) => (
              <div
                key={it.id}
                className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] truncate">
                    #{i + 1} · ₦{Number(it.metricValue || 0).toLocaleString('en-NG')}
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate">{it.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteItem(it.id)}
                  className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                  aria-label="Delete shift"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
